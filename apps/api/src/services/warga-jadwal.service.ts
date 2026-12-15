import { Role } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../lib/date";

export interface UpsertWargaKetersediaanInput {
  mingguId: number;
  isAvailable: boolean;
  catatanKetersediaan?: string | null;
  lokasiDefault?: string | null;
  gmapsUrlDefault?: string | null;
  wargaIds: number[];
}

function assertValidHttpsUrl(url: string | null | undefined): string | null {
  if (url === undefined || url === null) return null;
  const trimmed = url.trim();
  if (trimmed === "") return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      throw new Error("Protocol must be https");
    }
    return trimmed;
  } catch {
    throw new AppError(422, "Link Google Maps harus berupa URL valid dengan awalan https://", [
      { field: "gmapsUrlDefault", message: "URL wajib valid dan diawali dengan https://" },
    ]);
  }
}

async function resolveTargetMinggu(mingguId?: number) {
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

export async function getWargaKetersediaan(userId: number, mingguIdParam?: number) {
  const [user, minggu] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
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
            picUserId: true,
            kontakPic: true,
            rules: true,
            warga: {
              where: { role: Role.WARGA },
              orderBy: [{ angkatan: "asc" }, { nama: "asc" }],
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
      },
    }),
    resolveTargetMinggu(mingguIdParam),
  ]);

  if (!user) {
    throw new AppError(404, "Akun warga tidak ditemukan");
  }

  if (!minggu) {
    return {
      minggu: null,
      kelompok: user.kelompok
        ? {
            id: user.kelompok.id,
            namaKelompok: user.kelompok.namaKelompok,
            picUserId: user.kelompok.picUserId,
            kontakPic: user.kelompok.kontakPic,
            rules: user.kelompok.rules,
          }
        : null,
      ketersediaan: null,
      anggotaKelompok: [],
      wargaLuar: [],
      selectedWargaIds: [],
    };
  }

  const existing = await prisma.ketersediaanMingguan.findFirst({
    where: user.kelompokId
      ? { kelompokId: user.kelompokId, mingguId: minggu.id }
      : { ownerWargaId: user.id, mingguId: minggu.id },
    include: {
      updatedBy: {
        select: { id: true, nama: true },
      },
      wargaPeserta: {
        include: {
          warga: {
            select: {
              id: true,
              nama: true,
              nimNrp: true,
              angkatan: true,
              noKontak: true,
              kelompokId: true,
              kelompok: {
                select: { id: true, namaKelompok: true },
              },
            },
          },
        },
      },
    },
  });

  const groupMembers = user.kelompok?.warga ?? [
    {
      id: user.id,
      nama: user.nama,
      nimNrp: user.nimNrp,
      angkatan: user.angkatan,
      noKontak: user.noKontak,
    },
  ];
  const groupMemberIdSet = new Set(groupMembers.map((m) => m.id));

  const selectedIds = existing
    ? existing.wargaPeserta.map((wp) => wp.wargaId)
    : groupMembers.map((m) => m.id);
  const selectedIdSet = new Set(selectedIds);

  const anggotaKelompok = groupMembers.map((m) => ({
    ...m,
    isPic: user.kelompok?.picUserId === m.id,
    selected: selectedIdSet.has(m.id),
  }));

  const wargaLuar = existing
    ? existing.wargaPeserta
        .filter((wp) => !groupMemberIdSet.has(wp.wargaId))
        .map((wp) => ({
          id: wp.warga.id,
          nama: wp.warga.nama,
          nimNrp: wp.warga.nimNrp,
          angkatan: wp.warga.angkatan,
          noKontak: wp.warga.noKontak,
          kelompok: wp.warga.kelompok,
        }))
    : [];

  return {
    minggu: {
      id: minggu.id,
      nomorMinggu: minggu.nomorMinggu,
      tanggalMulai: formatIsoDate(minggu.tanggalMulai),
      tanggalSelesai: formatIsoDate(minggu.tanggalSelesai),
      targetMinWarga: minggu.targetMinWarga,
      isActive: minggu.isActive,
    },
    kelompok: user.kelompok
      ? {
          id: user.kelompok.id,
          namaKelompok: user.kelompok.namaKelompok,
          picUserId: user.kelompok.picUserId,
          kontakPic: user.kelompok.kontakPic,
          rules: user.kelompok.rules,
        }
      : null,
    ketersediaan: existing
      ? {
          id: existing.id,
          isAvailable: existing.isAvailable,
          catatanKetersediaan: existing.catatanKetersediaan,
          lokasiDefault: existing.lokasiDefault,
          gmapsUrlDefault: existing.gmapsUrlDefault,
          updatedBy: existing.updatedBy,
          updatedAt: existing.updatedAt,
        }
      : {
          id: null,
          isAvailable: false,
          catatanKetersediaan: null,
          lokasiDefault: null,
          gmapsUrlDefault: null,
          updatedBy: null,
          updatedAt: null,
        },
    anggotaKelompok,
    wargaLuar,
    selectedWargaIds: selectedIds,
  };
}

export async function upsertWargaKetersediaan(
  userId: number,
  input: UpsertWargaKetersediaanInput
) {
  const [user, minggu] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, kelompokId: true },
    }),
    prisma.mingguMit.findUnique({ where: { id: input.mingguId } }),
  ]);

  if (!user) {
    throw new AppError(404, "Akun warga tidak ditemukan");
  }
  if (!minggu) {
    throw new AppError(404, "Periode minggu MIT tidak ditemukan", [
      { field: "mingguId", message: "Minggu MIT tidak ditemukan" },
    ]);
  }

  const gmapsUrlDefault = assertValidHttpsUrl(input.gmapsUrlDefault);
  const catatanKetersediaan =
    input.catatanKetersediaan !== undefined && input.catatanKetersediaan !== null
      ? input.catatanKetersediaan.trim() || null
      : null;
  const lokasiDefault =
    input.lokasiDefault !== undefined && input.lokasiDefault !== null
      ? input.lokasiDefault.trim() || null
      : null;

  const uniqueWargaIds = Array.from(new Set(input.wargaIds));
  if (input.isAvailable && uniqueWargaIds.length === 0) {
    throw new AppError(
      422,
      "Minimal satu warga harus dipilih saat status ketersediaan diset AVAIL",
      [{ field: "wargaIds", message: "Pilih minimal 1 warga yang tersedia" }]
    );
  }

  const wargaUsers =
    uniqueWargaIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: uniqueWargaIds }, role: Role.WARGA },
          select: { id: true, kelompokId: true },
        })
      : [];

  if (wargaUsers.length !== uniqueWargaIds.length) {
    throw new AppError(422, "Sebagian wargaIds tidak ditemukan atau bukan role WARGA", [
      { field: "wargaIds", message: "Daftar warga mengandung ID tidak valid" },
    ]);
  }

  const wargaGroupMap = new Map(wargaUsers.map((w) => [w.id, w.kelompokId]));

  await prisma.$transaction(async (tx) => {
    const existing = await tx.ketersediaanMingguan.findFirst({
      where: user.kelompokId
        ? { kelompokId: user.kelompokId, mingguId: minggu.id }
        : { ownerWargaId: user.id, mingguId: minggu.id },
      select: { id: true },
    });

    let ketersediaanId: number;
    if (existing) {
      const updated = await tx.ketersediaanMingguan.update({
        where: { id: existing.id },
        data: {
          updatedById: user.id,
          isAvailable: input.isAvailable,
          catatanKetersediaan,
          lokasiDefault,
          gmapsUrlDefault,
        },
        select: { id: true },
      });
      ketersediaanId = updated.id;
    } else {
      const created = await tx.ketersediaanMingguan.create({
        data: {
          kelompokId: user.kelompokId,
          ownerWargaId: user.kelompokId ? null : user.id,
          mingguId: minggu.id,
          updatedById: user.id,
          isAvailable: input.isAvailable,
          catatanKetersediaan,
          lokasiDefault,
          gmapsUrlDefault,
        },
        select: { id: true },
      });
      ketersediaanId = created.id;
    }

    await tx.ketersediaanWarga.deleteMany({
      where: { ketersediaanId },
    });

    if (uniqueWargaIds.length > 0) {
      await tx.ketersediaanWarga.createMany({
        data: uniqueWargaIds.map((wId) => ({
          ketersediaanId,
          wargaId: wId,
          isFromKelompok:
            user.kelompokId !== null && wargaGroupMap.get(wId) === user.kelompokId,
        })),
      });
    }
  });

  return getWargaKetersediaan(userId, minggu.id);
}

export async function searchWargaDirectoryForUser(
  userId: number,
  search?: string,
  excludeOwnGroup = false
) {
  let excludeKelompokId: number | null | undefined = undefined;
  if (excludeOwnGroup) {
    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: { kelompokId: true },
    });
    excludeKelompokId = me?.kelompokId ?? null;
  }

  return searchWargaDirectory(search, excludeKelompokId);
}

export async function searchWargaDirectory(search?: string, excludeKelompokId?: number | null) {
  const q = search?.trim();
  const rows = await prisma.user.findMany({
    where: {
      role: Role.WARGA,
      ...(excludeKelompokId !== undefined && excludeKelompokId !== null
        ? { OR: [{ kelompokId: null }, { kelompokId: { not: excludeKelompokId } }] }
        : {}),
      ...(q
        ? {
            OR: [
              { nama: { contains: q, mode: "insensitive" } },
              { nimNrp: { contains: q, mode: "insensitive" } },
              { kelompok: { namaKelompok: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    orderBy: [{ angkatan: "asc" }, { nama: "asc" }],
    take: 30,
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
  });

  return rows;
}
