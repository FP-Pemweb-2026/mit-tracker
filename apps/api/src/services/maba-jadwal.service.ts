import { PermintaanStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export interface ListMabaKetersediaanFilters {
  mingguId?: number;
  angkatan?: number;
  kelompokId?: number;
  search?: string;
  limit?: number;
}

async function resolveTargetMinggu(mingguId?: number) {
  if (mingguId !== undefined) {
    return prisma.mingguMit.findUnique({ where: { id: mingguId } });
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

export async function listMabaKetersediaan(
  mabaId: number,
  filters: ListMabaKetersediaanFilters
) {
  const targetMinggu = await resolveTargetMinggu(filters.mingguId);
  if (!targetMinggu) {
    return { minggu: null, items: [] };
  }

  const search = filters.search?.trim();

  const where: Prisma.KetersediaanMingguanWhereInput = {
    isAvailable: true,
    mingguId: targetMinggu.id,
    ...(filters.kelompokId !== undefined ? { kelompokId: filters.kelompokId } : {}),
    ...(filters.angkatan !== undefined
      ? {
          wargaPeserta: {
            some: {
              warga: { angkatan: filters.angkatan },
            },
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { kelompok: { namaKelompok: { contains: search, mode: "insensitive" } } },
            { catatanKetersediaan: { contains: search, mode: "insensitive" } },
            {
              wargaPeserta: {
                some: {
                  warga: {
                    OR: [
                      { nama: { contains: search, mode: "insensitive" } },
                      { nimNrp: { contains: search, mode: "insensitive" } },
                    ],
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [rows, signedTtds, existingMeetings] = await Promise.all([
    prisma.ketersediaanMingguan.findMany({
      where,
      include: {
        minggu: {
          select: {
            id: true,
            nomorMinggu: true,
            tanggalMulai: true,
            tanggalSelesai: true,
          },
        },
        kelompok: {
          select: {
            id: true,
            namaKelompok: true,
            kontakPic: true,
            rules: true,
            deskripsi: true,
            pic: {
              select: {
                id: true,
                nama: true,
                nimNrp: true,
                angkatan: true,
                noKontak: true,
              },
            },
          },
        },
        ownerWarga: {
          select: {
            id: true,
            nama: true,
            nimNrp: true,
            angkatan: true,
            noKontak: true,
          },
        },
        wargaPeserta: {
          orderBy: [{ isFromKelompok: "desc" }, { id: "asc" }],
          include: {
            warga: {
              select: {
                id: true,
                nama: true,
                nimNrp: true,
                angkatan: true,
                noKontak: true,
                kelompok: {
                  select: { id: true, namaKelompok: true },
                },
              },
            },
          },
        },
      },
      orderBy: [{ kelompok: { namaKelompok: "asc" } }, { id: "asc" }],
      ...(filters.limit !== undefined ? { take: filters.limit } : {}),
    }),
    prisma.ttdPertemuan.findMany({
      where: { mabaId },
      select: { wargaId: true },
    }),
    prisma.pertemuanMit.findMany({
      where: {
        mingguId: targetMinggu.id,
        status: { in: [PermintaanStatus.PENDING, PermintaanStatus.APPROVED] },
        pesertaMaba: { some: { mabaId } },
      },
      select: {
        id: true,
        ketersediaanId: true,
        status: true,
      },
    }),
  ]);

  const signedWargaIds = new Set(signedTtds.map((t) => t.wargaId));
  const pendingKetersediaanIds = new Set(
    existingMeetings
      .filter((m) => m.status === PermintaanStatus.PENDING)
      .map((m) => m.ketersediaanId)
  );
  const approvedKetersediaanIds = new Set(
    existingMeetings
      .filter((m) => m.status === PermintaanStatus.APPROVED)
      .map((m) => m.ketersediaanId)
  );

  const items = rows.map((row) => {
    const wargaAvail = row.wargaPeserta.map((wp) => ({
      id: wp.warga.id,
      nama: wp.warga.nama,
      nimNrp: wp.warga.nimNrp,
      angkatan: wp.warga.angkatan,
      noKontak: wp.warga.noKontak,
      kelompok: wp.warga.kelompok,
      isFromKelompok: wp.isFromKelompok,
      sudahTtdSah: signedWargaIds.has(wp.warga.id),
    }));

    const angkatanMap = new Map<number, number>();
    for (const w of wargaAvail) {
      if (w.angkatan !== null) {
        angkatanMap.set(w.angkatan, (angkatanMap.get(w.angkatan) ?? 0) + 1);
      }
    }
    const angkatanSummary = Array.from(angkatanMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([angkatan, count]) => ({ angkatan, count }));

    const allWargaMet =
      wargaAvail.length > 0 && wargaAvail.every((w) => w.sudahTtdSah);

    return {
      id: row.id,
      mingguId: row.mingguId,
      minggu: {
        id: row.minggu.id,
        nomorMinggu: row.minggu.nomorMinggu,
        tanggalMulai: formatIsoDate(row.minggu.tanggalMulai),
        tanggalSelesai: formatIsoDate(row.minggu.tanggalSelesai),
      },
      kelompok: row.kelompok,
      ownerWarga: row.ownerWarga,
      catatanKetersediaan: row.catatanKetersediaan,
      lokasiDefault: row.lokasiDefault,
      gmapsUrlDefault: row.gmapsUrlDefault,
      wargaAvail,
      angkatanSummary,
      allWargaMet,
      hasPendingRequest: pendingKetersediaanIds.has(row.id),
      hasApprovedMeeting: approvedKetersediaanIds.has(row.id),
    };
  });

  return {
    minggu: {
      id: targetMinggu.id,
      nomorMinggu: targetMinggu.nomorMinggu,
      tanggalMulai: formatIsoDate(targetMinggu.tanggalMulai),
      tanggalSelesai: formatIsoDate(targetMinggu.tanggalSelesai),
      targetMinWarga: targetMinggu.targetMinWarga,
      isActive: targetMinggu.isActive,
    },
    items,
  };
}

export async function searchMabaDirectory(currentMabaId: number, search?: string) {
  const q = search?.trim();
  return prisma.user.findMany({
    where: {
      role: Role.MABA,
      id: { not: currentMabaId },
      ...(q
        ? {
            OR: [
              { nama: { contains: q, mode: "insensitive" } },
              { nimNrp: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ nama: "asc" }],
    take: 30,
    select: {
      id: true,
      nama: true,
      nimNrp: true,
      noKontak: true,
    },
  });
}
