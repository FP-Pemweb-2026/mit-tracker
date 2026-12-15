import { Role } from "@prisma/client";
import {
  MAX_ANGKATAN_YEAR,
  MIN_ANGKATAN_YEAR,
  resolveWargaAngkatan,
} from "../lib/angkatan";
import { parseCsv } from "../lib/csv";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { ALLOWED_CSV_MIMES } from "../middleware/upload";
import {
  emailValidator,
  type CreateUserInput,
  type UpdateUserInput,
} from "../validators/admin-users.validator";
import { roleSchema } from "../validators/common.validator";

const userSelect = {
  id: true,
  nimNrp: true,
  nama: true,
  email: true,
  role: true,
  angkatan: true,
  kelompokId: true,
  noKontak: true,
  createdAt: true,
  kelompok: {
    select: {
      id: true,
      namaKelompok: true,
    },
  },
} as const;

export interface ListUsersFilters {
  role?: Role;
  kelompokId?: number;
  angkatan?: number;
  search?: string;
}

async function assertUniqueUserIdentifiers(
  nimNrp: string,
  email: string,
  excludeId?: number
) {
  const existing = await prisma.user.findFirst({
    where: {
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      OR: [
        { nimNrp: { equals: nimNrp, mode: "insensitive" } },
        { email: { equals: email, mode: "insensitive" } },
      ],
    },
    select: { id: true, nimNrp: true, email: true },
  });

  if (existing) {
    const dupNim = existing.nimNrp.toLowerCase() === nimNrp.toLowerCase();
    const dupEmail = existing.email.toLowerCase() === email.toLowerCase();
    const fieldErrors = [];
    if (dupNim) fieldErrors.push({ field: "nimNrp", message: "NIM/NRP sudah terdaftar" });
    if (dupEmail) fieldErrors.push({ field: "email", message: "Email sudah terdaftar" });
    throw new AppError(
      409,
      dupNim && dupEmail
        ? "NIM/NRP dan Email sudah terdaftar"
        : dupNim
          ? "NIM/NRP sudah terdaftar"
          : "Email sudah terdaftar",
      fieldErrors
    );
  }
}

async function resolveAndValidateKelompokId(
  role: Role,
  kelompokId: number | null | undefined
): Promise<number | null> {
  if (kelompokId === null || kelompokId === undefined) return null;

  if (role !== Role.WARGA) {
    throw new AppError(422, "Kelompok warga hanya dapat ditetapkan untuk akun ber-role WARGA", [
      { field: "kelompokId", message: "Hanya role WARGA yang boleh memiliki kelompokId" },
    ]);
  }

  const kelompok = await prisma.kelompokWarga.findUnique({
    where: { id: kelompokId },
    select: { id: true },
  });
  if (!kelompok) {
    throw new AppError(422, `Kelompok dengan ID ${kelompokId} tidak ditemukan`, [
      { field: "kelompokId", message: "Kelompok warga tidak ditemukan" },
    ]);
  }

  return kelompok.id;
}

export async function listUsers(filters: ListUsersFilters) {
  const search = filters.search?.trim() ?? "";

  return prisma.user.findMany({
    where: {
      ...(filters.role ? { role: filters.role } : {}),
      ...(filters.kelompokId !== undefined ? { kelompokId: filters.kelompokId } : {}),
      ...(filters.angkatan !== undefined ? { angkatan: filters.angkatan } : {}),
      ...(search
        ? {
            OR: [
              { nama: { contains: search, mode: "insensitive" } },
              { nimNrp: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ role: "asc" }, { nama: "asc" }],
    select: userSelect,
  });
}

export async function createUser(input: CreateUserInput) {
  await assertUniqueUserIdentifiers(input.nimNrp, input.email);
  const validKelompokId = await resolveAndValidateKelompokId(input.role, input.kelompokId);
  const validAngkatan = resolveWargaAngkatan(input.role, input.nimNrp, input.angkatan, true);

  const passwordHash = await Bun.password.hash(input.password, {
    algorithm: "bcrypt",
    cost: 10,
  });

  return prisma.user.create({
    data: {
      nimNrp: input.nimNrp,
      nama: input.nama,
      email: input.email,
      passwordHash,
      role: input.role,
      angkatan: validAngkatan,
      kelompokId: validKelompokId,
      noKontak: input.noKontak ?? null,
    },
    select: userSelect,
  });
}

export async function importUsersFromCsv(file: Express.Multer.File | undefined) {
  if (!file) {
    throw new AppError(422, "File CSV wajib diunggah pada field 'file'", [
      { field: "file", message: "File CSV tidak ditemukan" },
    ]);
  }

  const extIsCsv = file.originalname.toLowerCase().endsWith(".csv");
  const mimeAllowed = ALLOWED_CSV_MIMES.has(file.mimetype.toLowerCase());
  if (!extIsCsv && !mimeAllowed) {
    throw new AppError(422, "Format file harus berupa CSV (.csv)", [
      { field: "file", message: "Hanya file .csv yang diperbolehkan" },
    ]);
  }

  const content = file.buffer.toString("utf-8");
  const parsedRows = parseCsv(content);
  if (parsedRows.length < 2) {
    throw new AppError(422, "File CSV kosong atau tidak memiliki baris data", [
      { field: "file", message: "CSV harus berisi header dan minimal 1 baris data" },
    ]);
  }

  const headers = parsedRows[0]!.map((h) => h.trim().toLowerCase());
  const requiredHeaders = ["nim_nrp", "nama", "email", "role", "password"];
  const missingHeaders = requiredHeaders.filter((h) => !headers.includes(h));
  if (missingHeaders.length > 0) {
    throw new AppError(
      422,
      `Header CSV tidak lengkap. Kolom wajib yang hilang: ${missingHeaders.join(", ")}`,
      [
        {
          field: "file",
          message:
            "Kolom wajib: nim_nrp, nama, email, role, password (opsional: angkatan, nama_kelompok, no_kontak)",
        },
      ]
    );
  }

  const colIdx = {
    nimNrp: headers.indexOf("nim_nrp"),
    nama: headers.indexOf("nama"),
    email: headers.indexOf("email"),
    role: headers.indexOf("role"),
    angkatan: headers.indexOf("angkatan"),
    namaKelompok: headers.indexOf("nama_kelompok"),
    noKontak: headers.indexOf("no_kontak"),
    password: headers.indexOf("password"),
  };

  const [existingUsers, kelompokRows] = await Promise.all([
    prisma.user.findMany({ select: { nimNrp: true, email: true } }),
    prisma.kelompokWarga.findMany({ select: { id: true, namaKelompok: true } }),
  ]);

  const seenNim = new Set(existingUsers.map((u) => u.nimNrp.toLowerCase()));
  const seenEmail = new Set(existingUsers.map((u) => u.email.toLowerCase()));
  const kelompokByName = new Map(
    kelompokRows.map((k) => [k.namaKelompok.trim().toLowerCase(), k.id])
  );

  const errors: Array<{ row: number; reason: string }> = [];
  let imported = 0;

  for (let i = 1; i < parsedRows.length; i++) {
    const rowNum = i + 1;
    const cols = parsedRows[i]!;
    const getCol = (idx: number) => (idx >= 0 ? (cols[idx] ?? "").trim() : "");

    const nimNrp = getCol(colIdx.nimNrp);
    const nama = getCol(colIdx.nama);
    const email = getCol(colIdx.email).toLowerCase();
    const rawRole = getCol(colIdx.role).toUpperCase();
    const rawAngkatan = getCol(colIdx.angkatan);
    const namaKelompok = getCol(colIdx.namaKelompok);
    const noKontak = getCol(colIdx.noKontak) || null;
    const password = colIdx.password >= 0 ? (cols[colIdx.password] ?? "") : "";

    if (!nimNrp || !nama || !email || !rawRole || !password) {
      errors.push({
        row: rowNum,
        reason: "Kolom wajib (nim_nrp, nama, email, role, password) tidak boleh kosong",
      });
      continue;
    }

    if (!emailValidator.safeParse(email).success) {
      errors.push({ row: rowNum, reason: `Format email tidak valid (${email})` });
      continue;
    }

    if (password.length < 8) {
      errors.push({ row: rowNum, reason: "Password minimal 8 karakter" });
      continue;
    }

    const parsedRole = roleSchema.safeParse(rawRole);
    if (!parsedRole.success) {
      errors.push({
        row: rowNum,
        reason: `Role tidak valid (${rawRole}); harus ADMIN, WARGA, atau MABA`,
      });
      continue;
    }
    const role = parsedRole.data;

    if (seenNim.has(nimNrp.toLowerCase())) {
      errors.push({ row: rowNum, reason: `NIM/NRP sudah terdaftar (${nimNrp})` });
      continue;
    }

    if (seenEmail.has(email)) {
      errors.push({ row: rowNum, reason: `Email sudah terdaftar (${email})` });
      continue;
    }

    let parsedAngkatan: number | null = null;
    if (rawAngkatan !== "") {
      if (role !== Role.WARGA) {
        errors.push({
          row: rowNum,
          reason: `Kolom angkatan hanya berlaku untuk role WARGA (bukan ${role})`,
        });
        continue;
      }
      if (!/^\d{4}$/.test(rawAngkatan)) {
        errors.push({
          row: rowNum,
          reason: `Angkatan tidak valid (${rawAngkatan}); harus 4 digit tahun`,
        });
        continue;
      }
      const yearNum = Number(rawAngkatan);
      if (yearNum < MIN_ANGKATAN_YEAR || yearNum > MAX_ANGKATAN_YEAR) {
        errors.push({
          row: rowNum,
          reason: `Angkatan harus antara ${MIN_ANGKATAN_YEAR}–${MAX_ANGKATAN_YEAR}`,
        });
        continue;
      }
      parsedAngkatan = yearNum;
    } else if (role === Role.WARGA) {
      parsedAngkatan = resolveWargaAngkatan(role, nimNrp, null, true);
    }

    let kelompokId: number | null = null;
    if (namaKelompok !== "") {
      if (role !== Role.WARGA) {
        errors.push({
          row: rowNum,
          reason: `Kolom nama_kelompok hanya boleh diisi untuk role WARGA (bukan ${role})`,
        });
        continue;
      }
      const matchedId = kelompokByName.get(namaKelompok.toLowerCase());
      if (matchedId === undefined) {
        errors.push({
          row: rowNum,
          reason: `Kelompok "${namaKelompok}" tidak ditemukan`,
        });
        continue;
      }
      kelompokId = matchedId;
    }

    const passwordHash = await Bun.password.hash(password, {
      algorithm: "bcrypt",
      cost: 10,
    });

    try {
      await prisma.user.create({
        data: {
          nimNrp,
          nama,
          email,
          passwordHash,
          role,
          angkatan: parsedAngkatan,
          kelompokId,
          noKontak,
        },
      });
      seenNim.add(nimNrp.toLowerCase());
      seenEmail.add(email);
      imported++;
    } catch (err) {
      errors.push({
        row: rowNum,
        reason: err instanceof Error ? err.message : "Gagal menyimpan baris ke database",
      });
    }
  }

  return {
    imported,
    failed: errors.length,
    errors,
  };
}

export async function updateUser(id: number, input: UpdateUserInput) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Akun pengguna tidak ditemukan");
  }

  const nextNim = input.nimNrp ?? existing.nimNrp;
  const nextEmail = input.email ?? existing.email;
  const nextRole = input.role ?? existing.role;

  if (input.nimNrp !== undefined || input.email !== undefined) {
    await assertUniqueUserIdentifiers(nextNim, nextEmail, id);
  }

  let nextKelompokId: number | null | undefined = undefined;
  if (input.kelompokId !== undefined) {
    nextKelompokId = await resolveAndValidateKelompokId(nextRole, input.kelompokId);
  } else if (nextRole !== Role.WARGA && existing.kelompokId !== null) {
    nextKelompokId = null;
  }

  let nextAngkatan: number | null | undefined = undefined;
  if (input.angkatan !== undefined) {
    nextAngkatan = resolveWargaAngkatan(nextRole, nextNim, input.angkatan, false);
  } else if (nextRole !== Role.WARGA && existing.angkatan !== null) {
    nextAngkatan = null;
  } else if (nextRole === Role.WARGA && existing.role !== Role.WARGA && existing.angkatan === null) {
    nextAngkatan = resolveWargaAngkatan(nextRole, nextNim, null, true);
  }

  let passwordHash: string | undefined;
  if (input.password !== undefined) {
    passwordHash = await Bun.password.hash(input.password, {
      algorithm: "bcrypt",
      cost: 10,
    });
  }

  return prisma.user.update({
    where: { id },
    data: {
      ...(input.nimNrp !== undefined ? { nimNrp: input.nimNrp } : {}),
      ...(input.nama !== undefined ? { nama: input.nama } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.noKontak !== undefined ? { noKontak: input.noKontak } : {}),
      ...(nextKelompokId !== undefined ? { kelompokId: nextKelompokId } : {}),
      ...(nextAngkatan !== undefined ? { angkatan: nextAngkatan } : {}),
      ...(passwordHash !== undefined ? { passwordHash } : {}),
    },
    select: userSelect,
  });
}

export async function deleteUser(actorId: number, targetId: number, force: boolean) {
  if (actorId === targetId) {
    throw new AppError(400, "Tidak dapat menghapus akun Anda sendiri");
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetId },
    include: {
      _count: {
        select: {
          ketersediaanDimiliki: true,
          ketersediaanDiubah: true,
          pertemuanDiajukan: true,
          pertemuanSebagaiMaba: true,
          pertemuanSebagaiWarga: true,
          ttdDiterima: true,
          ttdDiberikan: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Akun pengguna tidak ditemukan");
  }

  const counts = existing._count;
  const totalHistory =
    counts.ketersediaanDimiliki +
    counts.ketersediaanDiubah +
    counts.pertemuanDiajukan +
    counts.pertemuanSebagaiMaba +
    counts.pertemuanSebagaiWarga +
    counts.ttdDiterima +
    counts.ttdDiberikan;

  if (totalHistory > 0 && !force) {
    const rincian = [
      counts.ketersediaanDimiliki > 0 ? `${counts.ketersediaanDimiliki} ketersediaan` : null,
      counts.ketersediaanDiubah > 0
        ? `${counts.ketersediaanDiubah} ketersediaan yang pernah diubah`
        : null,
      counts.pertemuanDiajukan > 0
        ? `${counts.pertemuanDiajukan} pengajuan pertemuan`
        : null,
      counts.pertemuanSebagaiMaba > 0
        ? `${counts.pertemuanSebagaiMaba} pertemuan sebagai maba`
        : null,
      counts.pertemuanSebagaiWarga > 0
        ? `${counts.pertemuanSebagaiWarga} pertemuan sebagai warga`
        : null,
      counts.ttdDiterima > 0 ? `${counts.ttdDiterima} TTD diterima` : null,
      counts.ttdDiberikan > 0 ? `${counts.ttdDiberikan} TTD diberikan` : null,
    ]
      .filter(Boolean)
      .join(", ");

    throw new AppError(
      409,
      `Akun "${existing.nama}" masih memiliki riwayat MIT (${rincian}). Gunakan hapus paksa untuk menghapus akun beserta seluruh data terkait secara permanen.`
    );
  }

  if (force) {
    await prisma.$transaction(async (tx) => {
      const keterOwned = await tx.ketersediaanMingguan.findMany({
        where: { ownerWargaId: targetId },
        select: { id: true },
      });
      const keterOwnedIds = keterOwned.map((k) => k.id);

      const pertemuan = await tx.pertemuanMit.findMany({
        where: {
          OR: [
            { diajukanOlehId: targetId },
            { pesertaMaba: { some: { mabaId: targetId } } },
            { pesertaWarga: { some: { wargaId: targetId } } },
            ...(keterOwnedIds.length > 0 ? [{ ketersediaanId: { in: keterOwnedIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const pertemuanIds = pertemuan.map((p) => p.id);

      if (pertemuanIds.length > 0) {
        await tx.ttdPertemuan.deleteMany({
          where: { pertemuanId: { in: pertemuanIds } },
        });
        await tx.pertemuanMit.deleteMany({
          where: { id: { in: pertemuanIds } },
        });
      }

      await tx.ttdPertemuan.deleteMany({
        where: { OR: [{ mabaId: targetId }, { wargaId: targetId }] },
      });
      await tx.pertemuanMaba.deleteMany({ where: { mabaId: targetId } });
      await tx.pertemuanWarga.deleteMany({ where: { wargaId: targetId } });

      await tx.ketersediaanWarga.deleteMany({ where: { wargaId: targetId } });
      if (keterOwnedIds.length > 0) {
        await tx.ketersediaanMingguan.deleteMany({
          where: { id: { in: keterOwnedIds } },
        });
      }
      await tx.ketersediaanMingguan.updateMany({
        where: { updatedById: targetId },
        data: { updatedById: actorId },
      });

      await tx.kelompokWarga.updateMany({
        where: { picUserId: targetId },
        data: { picUserId: null },
      });

      await tx.user.delete({ where: { id: targetId } });
    });

    return {
      data: { id: targetId, force: true },
      message: "Akun pengguna beserta data terkait berhasil dihapus",
    };
  }

  await prisma.user.delete({ where: { id: targetId } });
  return {
    data: { id: targetId },
    message: "Akun pengguna berhasil dihapus",
  };
}
