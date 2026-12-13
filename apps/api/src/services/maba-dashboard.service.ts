import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export async function getMabaDashboard(mabaId: number) {
  const [activeMinggu, thresholds, ttdRows] = await Promise.all([
    prisma.mingguMit.findFirst({
      where: { isActive: true },
      orderBy: [{ nomorMinggu: "desc" }],
    }),
    prisma.thresholdAngkatan.findMany({
      orderBy: [{ angkatan: "asc" }],
    }),
    prisma.ttdPertemuan.findMany({
      where: { mabaId },
      select: {
        wargaId: true,
        mingguId: true,
        warga: {
          select: {
            angkatan: true,
          },
        },
      },
    }),
  ]);

  const allWargaIds = new Set<number>();
  const activeMingguWargaIds = new Set<number>();
  const angkatanWargaIds = new Map<number, Set<number>>();

  for (const row of ttdRows) {
    allWargaIds.add(row.wargaId);

    if (activeMinggu && row.mingguId === activeMinggu.id) {
      activeMingguWargaIds.add(row.wargaId);
    }

    const angkatan = row.warga.angkatan;
    if (angkatan !== null) {
      let set = angkatanWargaIds.get(angkatan);
      if (!set) {
        set = new Set<number>();
        angkatanWargaIds.set(angkatan, set);
      }
      set.add(row.wargaId);
    }
  }

  const mingguAktif = activeMinggu
    ? {
        id: activeMinggu.id,
        nomorMinggu: activeMinggu.nomorMinggu,
        tanggalMulai: formatIsoDate(activeMinggu.tanggalMulai),
        tanggalSelesai: formatIsoDate(activeMinggu.tanggalSelesai),
        tercapai: activeMingguWargaIds.size,
        target: activeMinggu.targetMinWarga,
        memenuhi: activeMingguWargaIds.size >= activeMinggu.targetMinWarga,
      }
    : null;

  const thresholdAngkatan = thresholds.map((t) => {
    const tercapai = angkatanWargaIds.get(t.angkatan)?.size ?? 0;
    return {
      id: t.id,
      angkatan: t.angkatan,
      tercapai,
      target: t.targetMinWarga,
      memenuhi: tercapai >= t.targetMinWarga,
    };
  });

  const totalTargetThreshold = thresholds.reduce(
    (sum, item) => sum + item.targetMinWarga,
    0
  );

  return {
    totalTtdSah: allWargaIds.size,
    totalTargetThreshold,
    mingguAktif,
    thresholdAngkatan,
  };
}

export async function getMabaRiwayatTtd(mabaId: number) {
  const rows = await prisma.ttdPertemuan.findMany({
    where: { mabaId },
    orderBy: [{ signedAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      pertemuanId: true,
      mingguId: true,
      ttdDigitalUrl: true,
      signedAt: true,
      minggu: {
        select: {
          nomorMinggu: true,
        },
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
          nama: true,
          nimNrp: true,
          angkatan: true,
          noKontak: true,
          kelompok: {
            select: {
              id: true,
              namaKelompok: true,
            },
          },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    pertemuanId: row.pertemuanId,
    mingguId: row.mingguId,
    nomorMinggu: row.minggu.nomorMinggu,
    waktuPertemuanFinal: row.pertemuan.waktuPertemuanFinal,
    lokasiFinal: row.pertemuan.lokasiFinal,
    gmapsUrlFinal: row.pertemuan.gmapsUrlFinal,
    completedAt: row.signedAt,
    ttdDigitalUrl: row.ttdDigitalUrl,
    warga: row.warga,
  }));
}
