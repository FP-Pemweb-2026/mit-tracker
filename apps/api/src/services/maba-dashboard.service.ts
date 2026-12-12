import { PermintaanStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export async function getMabaDashboard(mabaId: number) {
  const [activeMinggu, kelompokList, completedRows] = await Promise.all([
    prisma.mingguMit.findFirst({
      where: { isActive: true },
      orderBy: [{ nomorMinggu: "desc" }],
    }),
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
      select: {
        wargaId: true,
        mingguId: true,
        warga: {
          select: {
            kelompokId: true,
          },
        },
      },
    }),
  ]);

  const allWargaIds = new Set<number>();
  const activeMingguWargaIds = new Set<number>();
  const kelompokWargaIds = new Map<number, Set<number>>();

  for (const row of completedRows) {
    allWargaIds.add(row.wargaId);

    if (activeMinggu && row.mingguId === activeMinggu.id) {
      activeMingguWargaIds.add(row.wargaId);
    }

    const kId = row.warga.kelompokId;
    if (kId !== null) {
      let set = kelompokWargaIds.get(kId);
      if (!set) {
        set = new Set<number>();
        kelompokWargaIds.set(kId, set);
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

  const komposisi = kelompokList.map((k) => {
    const tercapai = kelompokWargaIds.get(k.id)?.size ?? 0;
    return {
      kelompokId: k.id,
      namaKelompok: k.namaKelompok,
      tercapai,
      target: k.targetMinKomposisi,
      memenuhi: tercapai >= k.targetMinKomposisi,
    };
  });

  return {
    totalTtdSah: allWargaIds.size,
    mingguAktif,
    komposisi,
  };
}

export async function getMabaRiwayatTtd(mabaId: number) {
  const rows = await prisma.permintaanMit.findMany({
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
      completedAt: true,
      ttdDigitalUrl: true,
      minggu: {
        select: {
          nomorMinggu: true,
        },
      },
      warga: {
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
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    mingguId: row.mingguId,
    nomorMinggu: row.minggu.nomorMinggu,
    waktuPertemuanFinal: row.waktuPertemuanFinal,
    lokasiFinal: row.lokasiFinal,
    gmapsUrlFinal: row.gmapsUrlFinal,
    completedAt: row.completedAt,
    ttdDigitalUrl: row.ttdDigitalUrl,
    warga: row.warga,
  }));
}
