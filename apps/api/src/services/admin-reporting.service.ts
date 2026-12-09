import { JadwalStatus, PermintaanStatus, Role, type MingguMit } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export type WargaStatusMinggu = "OPEN" | "FULL" | "NOT_OPENED";

export interface MonitoringWargaFilter {
  mingguId?: number;
  kelompokId?: number;
  status?: WargaStatusMinggu;
  search?: string;
}

export interface ReportingMabaFilter {
  mingguId?: number;
  memenuhiMinggu?: boolean;
  memenuhiKomposisi?: boolean;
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
  const minggu = await resolveTargetMinggu(filter.mingguId);
  const search = filter.search?.trim();

  const wargaList = await prisma.user.findMany({
    where: {
      role: Role.WARGA,
      ...(filter.kelompokId !== undefined ? { kelompokId: filter.kelompokId } : {}),
      ...(search
        ? {
            OR: [
              { nama: { contains: search, mode: "insensitive" } },
              { nimNrp: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ nama: "asc" }],
    select: {
      id: true,
      nama: true,
      nimNrp: true,
      noKontak: true,
      kelompok: {
        select: {
          id: true,
          namaKelompok: true,
        },
      },
    },
  });

  const wargaIds = wargaList.map((w) => w.id);

  // Aggregate slots & permintaan in 2 batch queries (no N+1)
  const slotStats = new Map<number, { total: number; open: number }>();
  const reqStats = new Map<number, { masuk: number; acc: number; selesai: number }>();

  if (minggu && wargaIds.length > 0) {
    const [jadwalGrouped, permintaanGrouped] = await Promise.all([
      prisma.jadwalKetersediaan.groupBy({
        by: ["wargaId", "status"],
        where: {
          mingguId: minggu.id,
          wargaId: { in: wargaIds },
        },
        _count: { _all: true },
      }),
      prisma.permintaanMit.groupBy({
        by: ["wargaId", "status"],
        where: {
          mingguId: minggu.id,
          wargaId: { in: wargaIds },
        },
        _count: { _all: true },
      }),
    ]);

    for (const row of jadwalGrouped) {
      const cur = slotStats.get(row.wargaId) ?? { total: 0, open: 0 };
      cur.total += row._count._all;
      if (row.status === JadwalStatus.OPEN) {
        cur.open += row._count._all;
      }
      slotStats.set(row.wargaId, cur);
    }

    for (const row of permintaanGrouped) {
      const cur = reqStats.get(row.wargaId) ?? { masuk: 0, acc: 0, selesai: 0 };
      if (row.status !== PermintaanStatus.CANCELLED) {
        cur.masuk += row._count._all;
      }
      if (
        row.status === PermintaanStatus.APPROVED ||
        row.status === PermintaanStatus.COMPLETED
      ) {
        cur.acc += row._count._all;
      }
      if (row.status === PermintaanStatus.COMPLETED) {
        cur.selesai += row._count._all;
      }
      reqStats.set(row.wargaId, cur);
    }
  }

  const allItems = wargaList.map((w) => {
    const slots = slotStats.get(w.id) ?? { total: 0, open: 0 };
    const reqs = reqStats.get(w.id) ?? { masuk: 0, acc: 0, selesai: 0 };

    let statusMinggu: WargaStatusMinggu;
    if (slots.total === 0) {
      statusMinggu = "NOT_OPENED";
    } else if (slots.open > 0) {
      statusMinggu = "OPEN";
    } else {
      statusMinggu = "FULL";
    }

    return {
      wargaId: w.id,
      nama: w.nama,
      nimNrp: w.nimNrp,
      noKontak: w.noKontak,
      kelompok: w.kelompok,
      statusMinggu,
      totalSlot: slots.total,
      requestMasuk: reqs.masuk,
      totalAcc: reqs.acc,
      totalSelesai: reqs.selesai,
    };
  });

  const summary = {
    totalWarga: allItems.length,
    sudahBuka: allItems.filter((item) => item.statusMinggu !== "NOT_OPENED").length,
    belumBuka: allItems.filter((item) => item.statusMinggu === "NOT_OPENED").length,
    totalSelesai: allItems.reduce((acc, item) => acc + item.totalSelesai, 0),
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

  const [mabaList, kelompokList] = await Promise.all([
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
    prisma.kelompokWarga.findMany({
      orderBy: [{ namaKelompok: "asc" }],
      select: {
        id: true,
        namaKelompok: true,
        targetMinKomposisi: true,
      },
    }),
  ]);

  const mabaIds = mabaList.map((m) => m.id);

  // Fetch all COMPLETED meetings for these maba in one batch query (no N+1)
  const completedRows =
    mabaIds.length > 0
      ? await prisma.permintaanMit.findMany({
          where: {
            mabaId: { in: mabaIds },
            status: PermintaanStatus.COMPLETED,
          },
          select: {
            mabaId: true,
            wargaId: true,
            mingguId: true,
            warga: {
              select: {
                kelompokId: true,
              },
            },
          },
        })
      : [];

  // Track unique warga per maba globally, per target minggu, and per kelompok
  const mabaAgg = new Map<
    number,
    {
      allWargaIds: Set<number>;
      mingguWargaIds: Set<number>;
      kelompokWargaIds: Map<number, Set<number>>;
    }
  >();

  for (const row of completedRows) {
    let agg = mabaAgg.get(row.mabaId);
    if (!agg) {
      agg = {
        allWargaIds: new Set<number>(),
        mingguWargaIds: new Set<number>(),
        kelompokWargaIds: new Map<number, Set<number>>(),
      };
      mabaAgg.set(row.mabaId, agg);
    }

    agg.allWargaIds.add(row.wargaId);

    if (minggu && row.mingguId === minggu.id) {
      agg.mingguWargaIds.add(row.wargaId);
    }

    const kId = row.warga.kelompokId;
    if (kId !== null) {
      let set = agg.kelompokWargaIds.get(kId);
      if (!set) {
        set = new Set<number>();
        agg.kelompokWargaIds.set(kId, set);
      }
      set.add(row.wargaId);
    }
  }

  const allItems = mabaList.map((maba) => {
    const agg = mabaAgg.get(maba.id);
    const totalTtdSah = agg?.allWargaIds.size ?? 0;
    const mingguTercapai = agg?.mingguWargaIds.size ?? 0;
    const memenuhiMinggu = mingguTercapai >= mingguTarget;

    const memenuhiKomposisi = kelompokList.every((k) => {
      if (k.targetMinKomposisi <= 0) return true;
      const achieved = agg?.kelompokWargaIds.get(k.id)?.size ?? 0;
      return achieved >= k.targetMinKomposisi;
    });

    return {
      mabaId: maba.id,
      nama: maba.nama,
      nimNrp: maba.nimNrp,
      email: maba.email,
      noKontak: maba.noKontak,
      totalTtdSah,
      mingguTercapai,
      mingguTarget,
      memenuhiMinggu,
      memenuhiKomposisi,
    };
  });

  const summary = {
    totalMaba: allItems.length,
    memenuhiMingguIni: allItems.filter((item) => item.memenuhiMinggu).length,
    belumMemenuhi: allItems.filter((item) => !item.memenuhiMinggu).length,
    komposisiLengkap: allItems.filter((item) => item.memenuhiKomposisi).length,
  };

  let items = allItems;
  if (filter.memenuhiMinggu !== undefined) {
    items = items.filter((item) => item.memenuhiMinggu === filter.memenuhiMinggu);
  }
  if (filter.memenuhiKomposisi !== undefined) {
    items = items.filter((item) => item.memenuhiKomposisi === filter.memenuhiKomposisi);
  }

  return {
    minggu: serializeMingguBrief(minggu),
    summary,
    items,
  };
}

export async function getReportingMabaDetail(mabaId: number, mingguId?: number) {
  const [maba, minggu, kelompokList, completedList] = await Promise.all([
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
    prisma.kelompokWarga.findMany({
      orderBy: [{ namaKelompok: "asc" }],
      select: {
        id: true,
        namaKelompok: true,
        targetMinKomposisi: true,
      },
    }),
    prisma.permintaanMit.findMany({
      where: {
        mabaId,
        status: PermintaanStatus.COMPLETED,
      },
      orderBy: [{ completedAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        mingguId: true,
        waktuPertemuanFinal: true,
        lokasiFinal: true,
        gmapsUrlFinal: true,
        ttdDigitalUrl: true,
        completedAt: true,
        minggu: {
          select: {
            nomorMinggu: true,
          },
        },
        warga: {
          select: {
            id: true,
            nimNrp: true,
            nama: true,
            kelompok: {
              select: {
                id: true,
                namaKelompok: true,
              },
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
  const kelompokWargaIds = new Map<number, Set<number>>();

  for (const row of completedList) {
    allWargaIds.add(row.warga.id);
    if (minggu && row.mingguId === minggu.id) {
      mingguWargaIds.add(row.warga.id);
    }
    const kId = row.warga.kelompok?.id ?? null;
    if (kId !== null) {
      let set = kelompokWargaIds.get(kId);
      if (!set) {
        set = new Set<number>();
        kelompokWargaIds.set(kId, set);
      }
      set.add(row.warga.id);
    }
  }

  const komposisi = kelompokList.map((k) => {
    const tercapai = kelompokWargaIds.get(k.id)?.size ?? 0;
    const kekurangan = Math.max(k.targetMinKomposisi - tercapai, 0);
    return {
      kelompokId: k.id,
      namaKelompok: k.namaKelompok,
      tercapai,
      target: k.targetMinKomposisi,
      kekurangan,
      terpenuhi: kekurangan === 0,
    };
  });

  const mingguTarget = minggu?.targetMinWarga ?? 8;
  const mingguTercapai = mingguWargaIds.size;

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
      mingguTercapai,
      mingguTarget,
      memenuhiMinggu: mingguTercapai >= mingguTarget,
      memenuhiKomposisi: komposisi.every((k) => k.terpenuhi),
    },
    komposisi,
    riwayatSelesai: completedList.map((row) => ({
      permintaanId: row.id,
      mingguId: row.mingguId,
      nomorMinggu: row.minggu.nomorMinggu,
      warga: row.warga,
      waktuPertemuanFinal: row.waktuPertemuanFinal,
      lokasiFinal: row.lokasiFinal,
      gmapsUrlFinal: row.gmapsUrlFinal,
      ttdDigitalUrl: row.ttdDigitalUrl,
      completedAt: row.completedAt,
    })),
  };
}
