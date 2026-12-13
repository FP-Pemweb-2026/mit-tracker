import { PermintaanStatus, Role, type MingguMit } from "@prisma/client";
import { getAturanMitConfig } from "../lib/angkatan";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export type WargaStatusMinggu = "OPEN" | "NOT_AVAILABLE" | "NOT_OPENED";

export interface MonitoringWargaFilter {
  mingguId?: number;
  kelompokId?: number;
  angkatan?: number;
  status?: WargaStatusMinggu;
  search?: string;
}

export interface ReportingMabaFilter {
  mingguId?: number;
  memenuhiMinggu?: boolean;
  memenuhiThreshold?: boolean;
  search?: string;
}

export function serializeMingguBrief(m: MingguMit | null) {
  if (!m) return null;
  return {
    id: m.id,
    nomorMinggu: m.nomorMinggu,
    tanggalMulai: formatIsoDate(m.tanggalMulai),
    tanggalSelesai: formatIsoDate(m.tanggalSelesai),
    targetMinWarga: m.targetMinWarga,
    isActive: m.isActive,
  };
}

export async function resolveTargetMinggu(mingguId?: number): Promise<MingguMit | null> {
  if (mingguId !== undefined) {
    const found = await prisma.mingguMit.findUnique({ where: { id: mingguId } });
    if (!found) {
      throw new AppError(404, `Periode minggu dengan ID ${mingguId} tidak ditemukan`);
    }
    return found;
  }

  const active = await prisma.mingguMit.findFirst({
    where: { isActive: true },
    orderBy: [{ nomorMinggu: "desc" }],
  });
  if (active) return active;

  return prisma.mingguMit.findFirst({
    orderBy: [{ nomorMinggu: "desc" }],
  });
}

export async function getMonitoringWarga(filter: MonitoringWargaFilter) {
  const [minggu, aturan] = await Promise.all([
    resolveTargetMinggu(filter.mingguId),
    getAturanMitConfig(),
  ]);
  const search = filter.search?.trim();

  const wargaList = await prisma.user.findMany({
    where: {
      role: Role.WARGA,
      ...(filter.kelompokId !== undefined ? { kelompokId: filter.kelompokId } : {}),
      ...(filter.angkatan !== undefined ? { angkatan: filter.angkatan } : {}),
      ...(search
        ? {
            OR: [
              { nama: { contains: search, mode: "insensitive" } },
              { nimNrp: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ angkatan: "asc" }, { nama: "asc" }],
    select: {
      id: true,
      nama: true,
      nimNrp: true,
      angkatan: true,
      noKontak: true,
      kelompokId: true,
      kelompok: {
        select: {
          id: true,
          namaKelompok: true,
        },
      },
    },
  });

  const wargaIds = wargaList.map((w) => w.id);
  const availWargaSet = new Set<number>();
  const closedKelompokSet = new Set<number>();
  const closedOwnerSet = new Set<number>();
  const reqStats = new Map<number, { masuk: number; acc: number; selesai: number }>();

  const ensureReqStat = (wId: number) => {
    let cur = reqStats.get(wId);
    if (!cur) {
      cur = { masuk: 0, acc: 0, selesai: 0 };
      reqStats.set(wId, cur);
    }
    return cur;
  };

  if (minggu && wargaIds.length > 0) {
    const [ketersediaanRows, pertemuanWargaRows, ttdGrouped] = await Promise.all([
      prisma.ketersediaanMingguan.findMany({
        where: { mingguId: minggu.id },
        select: {
          id: true,
          kelompokId: true,
          ownerWargaId: true,
          isAvailable: true,
          wargaPeserta: {
            where: { wargaId: { in: wargaIds } },
            select: { wargaId: true },
          },
        },
      }),
      prisma.pertemuanWarga.findMany({
        where: {
          wargaId: { in: wargaIds },
          pertemuan: { mingguId: minggu.id },
        },
        select: {
          wargaId: true,
          pertemuan: {
            select: { status: true },
          },
        },
      }),
      prisma.ttdPertemuan.groupBy({
        by: ["wargaId"],
        where: {
          mingguId: minggu.id,
          wargaId: { in: wargaIds },
        },
        _count: { _all: true },
      }),
    ]);

    for (const k of ketersediaanRows) {
      if (k.isAvailable) {
        for (const wp of k.wargaPeserta) {
          availWargaSet.add(wp.wargaId);
        }
      } else {
        if (k.kelompokId !== null) closedKelompokSet.add(k.kelompokId);
        if (k.ownerWargaId !== null) closedOwnerSet.add(k.ownerWargaId);
      }
    }

    for (const pw of pertemuanWargaRows) {
      const cur = ensureReqStat(pw.wargaId);
      if (pw.pertemuan.status !== PermintaanStatus.CANCELLED) {
        cur.masuk += 1;
      }
      if (
        pw.pertemuan.status === PermintaanStatus.APPROVED ||
        pw.pertemuan.status === PermintaanStatus.COMPLETED
      ) {
        cur.acc += 1;
      }
    }

    for (const row of ttdGrouped) {
      ensureReqStat(row.wargaId).selesai = row._count._all;
    }
  }

  const allItems = wargaList.map((w) => {
    const reqs = reqStats.get(w.id) ?? { masuk: 0, acc: 0, selesai: 0 };

    let statusMinggu: WargaStatusMinggu;
    if (availWargaSet.has(w.id)) {
      statusMinggu = "OPEN";
    } else if (
      (w.kelompokId !== null && closedKelompokSet.has(w.kelompokId)) ||
      closedOwnerSet.has(w.id)
    ) {
      statusMinggu = "NOT_AVAILABLE";
    } else {
      statusMinggu = "NOT_OPENED";
    }

    return {
      wargaId: w.id,
      nama: w.nama,
      nimNrp: w.nimNrp,
      angkatan: w.angkatan,
      noKontak: w.noKontak,
      kelompok: w.kelompok,
      statusMinggu,
      requestMasuk: reqs.masuk,
      totalAcc: reqs.acc,
      totalSelesai: reqs.selesai,
      warnMaxMabaPerWargaMinggu: aturan.warnMaxMabaPerWargaMinggu,
      exceedsWeeklyWarning: reqs.selesai >= aturan.warnMaxMabaPerWargaMinggu,
    };
  });

  const summary = {
    totalWarga: allItems.length,
    sudahBuka: allItems.filter((item) => item.statusMinggu === "OPEN").length,
    tidakAvail: allItems.filter((item) => item.statusMinggu === "NOT_AVAILABLE").length,
    belumBuka: allItems.filter((item) => item.statusMinggu === "NOT_OPENED").length,
    totalSelesai: allItems.reduce((acc, item) => acc + item.totalSelesai, 0),
    warnMaxMabaPerWargaMinggu: aturan.warnMaxMabaPerWargaMinggu,
  };

  const items = filter.status
    ? allItems.filter((item) => item.statusMinggu === filter.status)
    : allItems;

  return {
    minggu: serializeMingguBrief(minggu),
    summary,
    items,
  };
}

export async function getReportingMaba(filter: ReportingMabaFilter) {
  const minggu = await resolveTargetMinggu(filter.mingguId);
  const mingguTarget = minggu?.targetMinWarga ?? 8;
  const search = filter.search?.trim();

  const [mabaList, thresholds] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: Role.MABA,
        ...(search
          ? {
              OR: [
                { nama: { contains: search, mode: "insensitive" } },
                { nimNrp: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ nimNrp: "asc" }],
      select: {
        id: true,
        nama: true,
        nimNrp: true,
        email: true,
        noKontak: true,
      },
    }),
    prisma.thresholdAngkatan.findMany({
      orderBy: [{ angkatan: "asc" }],
    }),
  ]);

  const mabaIds = mabaList.map((m) => m.id);
  const totalTargetThreshold = thresholds.reduce(
    (sum, t) => sum + t.targetMinWarga,
    0
  );

  const ttdRows =
    mabaIds.length > 0
      ? await prisma.ttdPertemuan.findMany({
          where: { mabaId: { in: mabaIds } },
          select: {
            mabaId: true,
            wargaId: true,
            mingguId: true,
            warga: {
              select: { angkatan: true },
            },
          },
        })
      : [];

  const mabaAgg = new Map<
    number,
    {
      allWargaIds: Set<number>;
      mingguWargaIds: Set<number>;
      angkatanWargaIds: Map<number, Set<number>>;
    }
  >();

  for (const row of ttdRows) {
    let agg = mabaAgg.get(row.mabaId);
    if (!agg) {
      agg = {
        allWargaIds: new Set<number>(),
        mingguWargaIds: new Set<number>(),
        angkatanWargaIds: new Map<number, Set<number>>(),
      };
      mabaAgg.set(row.mabaId, agg);
    }

    agg.allWargaIds.add(row.wargaId);

    if (minggu && row.mingguId === minggu.id) {
      agg.mingguWargaIds.add(row.wargaId);
    }

    const angkatan = row.warga.angkatan;
    if (angkatan !== null) {
      let set = agg.angkatanWargaIds.get(angkatan);
      if (!set) {
        set = new Set<number>();
        agg.angkatanWargaIds.set(angkatan, set);
      }
      set.add(row.wargaId);
    }
  }

  const allItems = mabaList.map((maba) => {
    const agg = mabaAgg.get(maba.id);
    const totalTtdSah = agg?.allWargaIds.size ?? 0;
    const mingguTercapai = agg?.mingguWargaIds.size ?? 0;
    const memenuhiMinggu = mingguTercapai >= mingguTarget;

    const thresholdProgress = thresholds.map((t) => {
      const tercapai = agg?.angkatanWargaIds.get(t.angkatan)?.size ?? 0;
      return {
        angkatan: t.angkatan,
        tercapai,
        target: t.targetMinWarga,
        memenuhi: tercapai >= t.targetMinWarga,
      };
    });

    const memenuhiThreshold = thresholdProgress.every((tp) => tp.memenuhi);

    return {
      mabaId: maba.id,
      nama: maba.nama,
      nimNrp: maba.nimNrp,
      email: maba.email,
      noKontak: maba.noKontak,
      totalTtdSah,
      totalTargetThreshold,
      mingguTercapai,
      mingguTarget,
      memenuhiMinggu,
      memenuhiThreshold,
      thresholdProgress,
    };
  });

  const summary = {
    totalMaba: allItems.length,
    memenuhiMingguIni: allItems.filter((item) => item.memenuhiMinggu).length,
    belumMemenuhi: allItems.filter((item) => !item.memenuhiMinggu).length,
    thresholdLengkap: allItems.filter((item) => item.memenuhiThreshold).length,
    totalTargetThreshold,
  };

  let items = allItems;
  if (filter.memenuhiMinggu !== undefined) {
    items = items.filter((item) => item.memenuhiMinggu === filter.memenuhiMinggu);
  }
  if (filter.memenuhiThreshold !== undefined) {
    items = items.filter((item) => item.memenuhiThreshold === filter.memenuhiThreshold);
  }

  return {
    minggu: serializeMingguBrief(minggu),
    thresholds: thresholds.map((t) => ({
      angkatan: t.angkatan,
      targetMinWarga: t.targetMinWarga,
    })),
    summary,
    items,
  };
}

export async function getReportingMabaDetail(mabaId: number, mingguId?: number) {
  const [maba, minggu, thresholds, ttdList] = await Promise.all([
    prisma.user.findUnique({
      where: { id: mabaId },
      select: {
        id: true,
        nimNrp: true,
        nama: true,
        email: true,
        role: true,
        noKontak: true,
      },
    }),
    resolveTargetMinggu(mingguId),
    prisma.thresholdAngkatan.findMany({
      orderBy: [{ angkatan: "asc" }],
    }),
    prisma.ttdPertemuan.findMany({
      where: { mabaId },
      orderBy: [{ signedAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        pertemuanId: true,
        mingguId: true,
        ttdDigitalUrl: true,
        signedAt: true,
        minggu: {
          select: { nomorMinggu: true },
        },
        pertemuan: {
          select: {
            waktuPertemuanFinal: true,
            lokasiFinal: true,
            gmapsUrlFinal: true,
          },
        },
        warga: {
          select: {
            id: true,
            nimNrp: true,
            nama: true,
            angkatan: true,
            kelompok: {
              select: { id: true, namaKelompok: true },
            },
          },
        },
      },
    }),
  ]);

  if (!maba || maba.role !== Role.MABA) {
    throw new AppError(404, "Data Maba tidak ditemukan");
  }

  const allWargaIds = new Set<number>();
  const mingguWargaIds = new Set<number>();
  const angkatanWargaIds = new Map<number, Set<number>>();

  for (const row of ttdList) {
    allWargaIds.add(row.warga.id);
    if (minggu && row.mingguId === minggu.id) {
      mingguWargaIds.add(row.warga.id);
    }
    const angkatan = row.warga.angkatan;
    if (angkatan !== null) {
      let set = angkatanWargaIds.get(angkatan);
      if (!set) {
        set = new Set<number>();
        angkatanWargaIds.set(angkatan, set);
      }
      set.add(row.warga.id);
    }
  }

  const thresholdAngkatan = thresholds.map((t) => {
    const tercapai = angkatanWargaIds.get(t.angkatan)?.size ?? 0;
    const kekurangan = Math.max(t.targetMinWarga - tercapai, 0);
    return {
      angkatan: t.angkatan,
      tercapai,
      target: t.targetMinWarga,
      kekurangan,
      terpenuhi: kekurangan === 0,
    };
  });

  const mingguTarget = minggu?.targetMinWarga ?? 8;
  const mingguTercapai = mingguWargaIds.size;
  const totalTargetThreshold = thresholds.reduce(
    (sum, t) => sum + t.targetMinWarga,
    0
  );

  return {
    maba: {
      id: maba.id,
      nimNrp: maba.nimNrp,
      nama: maba.nama,
      email: maba.email,
      noKontak: maba.noKontak,
    },
    minggu: serializeMingguBrief(minggu),
    ringkasan: {
      totalTtdSah: allWargaIds.size,
      totalTargetThreshold,
      mingguTercapai,
      mingguTarget,
      memenuhiMinggu: mingguTercapai >= mingguTarget,
      memenuhiThreshold: thresholdAngkatan.every((k) => k.terpenuhi),
    },
    thresholdAngkatan,
    riwayatSelesai: ttdList.map((row) => ({
      id: row.id,
      pertemuanId: row.pertemuanId,
      mingguId: row.mingguId,
      nomorMinggu: row.minggu.nomorMinggu,
      warga: row.warga,
      waktuPertemuanFinal: row.pertemuan.waktuPertemuanFinal,
      lokasiFinal: row.pertemuan.lokasiFinal,
      gmapsUrlFinal: row.pertemuan.gmapsUrlFinal,
      ttdDigitalUrl: row.ttdDigitalUrl,
      completedAt: row.signedAt,
    })),
  };
}
