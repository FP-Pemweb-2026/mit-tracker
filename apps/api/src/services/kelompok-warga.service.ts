import { Role } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import type {
  CreateKelompokInput,
  MapMembersInput,
  UpdateKelompokInput,
  UpdateOwnKelompokInput,
} from "../validators/kelompok-warga.validator";

const kelompokInclude = {
  pic: {
    select: {
      id: true,
      nimNrp: true,
      nama: true,
      angkatan: true,
      noKontak: true,
    },
  },
  warga: {
    where: { role: Role.WARGA },
    orderBy: [{ angkatan: "asc" as const }, { nama: "asc" as const }],
    select: {
      id: true,
      nimNrp: true,
      nama: true,
      angkatan: true,
      noKontak: true,
    },
  },
  _count: {
    select: {
      warga: {
        where: { role: Role.WARGA },
      },
    },
  },
};

type KelompokWithRelations = {
  id: number;
  namaKelompok: string;
  deskripsi: string | null;
  picUserId: number | null;
  kontakPic: string | null;
  rules: string | null;
  pic: {
    id: number;
    nimNrp: string;
    nama: string;
    angkatan: number | null;
    noKontak: string | null;
  } | null;
  warga: Array<{
    id: number;
    nimNrp: string;
    nama: string;
    angkatan: number | null;
    noKontak: string | null;
  }>;
  _count: {
    warga: number;
  };
};

function serializeKelompok(k: KelompokWithRelations) {
  return {
    id: k.id,
    namaKelompok: k.namaKelompok,
    deskripsi: k.deskripsi,
    picUserId: k.picUserId,
    kontakPic: k.kontakPic,
    rules: k.rules,
    pic: k.pic,
    anggota: k.warga,
    jumlahWarga: k._count.warga,
  };
}

async function resolvePicUserId(picUserId: number | null | undefined): Promise<number | null> {
  if (picUserId === undefined || picUserId === null) return null;
  const user = await prisma.user.findUnique({
    where: { id: picUserId },
    select: { id: true, role: true },
  });
  if (!user) {
    throw new AppError(422, `User PIC dengan ID ${picUserId} tidak ditemukan`, [
      { field: "picUserId", message: "User PIC tidak ditemukan" },
    ]);
  }
  if (user.role !== Role.WARGA) {
    throw new AppError(422, "PIC kelompok harus berasal dari akun ber-role WARGA", [
      { field: "picUserId", message: "Hanya akun WARGA yang dapat menjadi PIC" },
    ]);
  }
  return user.id;
}

/**
 * Untuk self-service WARGA: PIC wajib anggota kelompok yang sama.
 */
async function resolveOwnKelompokPic(
  picUserId: number | null | undefined,
  kelompokId: number
): Promise<number | null> {
  if (picUserId === undefined || picUserId === null) return null;
  const user = await prisma.user.findUnique({
    where: { id: picUserId },
    select: { id: true, role: true, kelompokId: true, nama: true },
  });
  if (!user) {
    throw new AppError(422, `User PIC dengan ID ${picUserId} tidak ditemukan`, [
      { field: "picUserId", message: "User PIC tidak ditemukan" },
    ]);
  }
  if (user.role !== Role.WARGA) {
    throw new AppError(422, "PIC kelompok harus berasal dari akun ber-role WARGA", [
      { field: "picUserId", message: "Hanya akun WARGA yang dapat menjadi PIC" },
    ]);
  }
  if (user.kelompokId !== kelompokId) {
    throw new AppError(422, `PIC "${user.nama}" harus anggota kelompok ini`, [
      { field: "picUserId", message: "PIC harus anggota kelompok ini" },
    ]);
  }
  return user.id;
}

async function assertUniqueNamaKelompok(namaKelompok: string, excludeId?: number) {
  const existing = await prisma.kelompokWarga.findFirst({
    where: {
      namaKelompok: { equals: namaKelompok, mode: "insensitive" },
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, `Kelompok dengan nama "${namaKelompok}" sudah terdaftar`, [
      { field: "namaKelompok", message: "Nama kelompok sudah digunakan" },
    ]);
  }
}

export async function listKelompokWarga() {
  const rows = await prisma.kelompokWarga.findMany({
    orderBy: [{ namaKelompok: "asc" }],
    include: kelompokInclude,
  });

  return rows.map(serializeKelompok);
}

export async function getMyKelompokWarga(kelompokId: number | null) {
  if (kelompokId === null) {
    return {
      data: null,
      message: "Anda belum tergabung dalam kelompok warga",
    };
  }

  const k = await prisma.kelompokWarga.findUnique({
    where: { id: kelompokId },
    include: kelompokInclude,
  });

  if (!k) {
    return {
      data: null,
      message: "Kelompok warga tidak ditemukan",
    };
  }

  return {
    data: serializeKelompok(k),
    message: "OK",
  };
}

export async function updateOwnKelompokWarga(
  kelompokId: number | null,
  input: UpdateOwnKelompokInput
) {
  if (kelompokId === null) {
    throw new AppError(400, "Anda belum tergabung dalam kelompok warga");
  }

  const existing = await prisma.kelompokWarga.findUnique({
    where: { id: kelompokId },
  });
  if (!existing) {
    throw new AppError(404, "Kelompok warga tidak ditemukan");
  }

  let nextPicUserId: number | null | undefined = undefined;
  if (input.picUserId !== undefined) {
    nextPicUserId = await resolveOwnKelompokPic(input.picUserId, kelompokId);
  }

  const updated = await prisma.kelompokWarga.update({
    where: { id: kelompokId },
    data: {
      ...(input.deskripsi !== undefined ? { deskripsi: input.deskripsi } : {}),
      ...(nextPicUserId !== undefined ? { picUserId: nextPicUserId } : {}),
      ...(input.kontakPic !== undefined ? { kontakPic: input.kontakPic } : {}),
      ...(input.rules !== undefined ? { rules: input.rules } : {}),
    },
    include: kelompokInclude,
  });

  return serializeKelompok(updated);
}

export async function createKelompokWarga(input: CreateKelompokInput) {
  await assertUniqueNamaKelompok(input.namaKelompok);
  const picUserId = await resolvePicUserId(input.picUserId);

  const created = await prisma.kelompokWarga.create({
    data: {
      namaKelompok: input.namaKelompok,
      deskripsi: input.deskripsi ?? null,
      picUserId,
      kontakPic: input.kontakPic ?? null,
      rules: input.rules ?? null,
    },
    include: kelompokInclude,
  });

  return serializeKelompok(created);
}

export async function updateKelompokWarga(id: number, input: UpdateKelompokInput) {
  const existing = await prisma.kelompokWarga.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Kelompok warga tidak ditemukan");
  }

  if (input.namaKelompok !== undefined) {
    await assertUniqueNamaKelompok(input.namaKelompok, id);
  }

  let nextPicUserId: number | null | undefined = undefined;
  if (input.picUserId !== undefined) {
    nextPicUserId = await resolvePicUserId(input.picUserId);
  }

  const updated = await prisma.kelompokWarga.update({
    where: { id },
    data: {
      ...(input.namaKelompok !== undefined ? { namaKelompok: input.namaKelompok } : {}),
      ...(input.deskripsi !== undefined ? { deskripsi: input.deskripsi } : {}),
      ...(nextPicUserId !== undefined ? { picUserId: nextPicUserId } : {}),
      ...(input.kontakPic !== undefined ? { kontakPic: input.kontakPic } : {}),
      ...(input.rules !== undefined ? { rules: input.rules } : {}),
    },
    include: kelompokInclude,
  });

  return serializeKelompok(updated);
}

export async function deleteKelompokWarga(id: number) {
  const existing = await prisma.kelompokWarga.findUnique({
    where: { id },
    include: {
      _count: {
        select: { warga: true },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Kelompok warga tidak ditemukan");
  }

  if (existing._count.warga > 0) {
    throw new AppError(
      409,
      `Tidak dapat menghapus kelompok "${existing.namaKelompok}" karena masih memiliki ${existing._count.warga} warga terdaftar. Pindahkan warga terlebih dahulu.`
    );
  }

  await prisma.kelompokWarga.delete({ where: { id } });
  return { id };
}

export async function mapKelompokMembers(id: number, input: MapMembersInput) {
  const { wargaIds, mode } = input;

  const kelompok = await prisma.kelompokWarga.findUnique({ where: { id } });
  if (!kelompok) {
    throw new AppError(404, "Kelompok warga tidak ditemukan");
  }

  const uniqueIds = Array.from(new Set(wargaIds));

  if (uniqueIds.length > 0) {
    const users = await prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, role: true, nama: true },
    });

    const foundMap = new Map(users.map((u) => [u.id, u]));
    const missingIds = uniqueIds.filter((uid) => !foundMap.has(uid));
    const nonWarga = users.filter((u) => u.role !== Role.WARGA);

    if (missingIds.length > 0 || nonWarga.length > 0) {
      const fieldErrors = [
        ...missingIds.map((uid) => ({
          field: "wargaIds",
          message: `User ID ${uid} tidak ditemukan`,
        })),
        ...nonWarga.map((u) => ({
          field: "wargaIds",
          message: `User "${u.nama}" (ID ${u.id}) ber-role ${u.role}, bukan WARGA`,
        })),
      ];
      throw new AppError(
        422,
        "Daftar wargaIds mengandung user tidak valid atau bukan ber-role WARGA",
        fieldErrors
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    if (mode === "set") {
      await tx.user.updateMany({
        where: {
          kelompokId: id,
          role: Role.WARGA,
          ...(uniqueIds.length > 0 ? { id: { notIn: uniqueIds } } : {}),
        },
        data: { kelompokId: null },
      });
    }

    if (uniqueIds.length > 0) {
      await tx.user.updateMany({
        where: { id: { in: uniqueIds }, role: Role.WARGA },
        data: { kelompokId: id },
      });
    }

    if (
      mode === "set" &&
      kelompok.picUserId !== null &&
      !uniqueIds.includes(kelompok.picUserId)
    ) {
      await tx.kelompokWarga.update({
        where: { id },
        data: { picUserId: null },
      });
    }
  });

  const members = await prisma.user.findMany({
    where: { kelompokId: id, role: Role.WARGA },
    orderBy: [{ angkatan: "asc" }, { nama: "asc" }],
    select: {
      id: true,
      nimNrp: true,
      nama: true,
      email: true,
      angkatan: true,
      noKontak: true,
    },
  });

  return {
    id: kelompok.id,
    namaKelompok: kelompok.namaKelompok,
    jumlahWarga: members.length,
    members,
  };
}
