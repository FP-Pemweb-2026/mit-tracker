import { Role } from "@prisma/client";
import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import {
  MAX_ANGKATAN_YEAR,
  MIN_ANGKATAN_YEAR,
  resolveWargaAngkatan,
} from "../lib/angkatan";
import { parseCsv } from "../lib/csv";
import { AppError, asyncHandler, parseIntParam, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireRole(Role.ADMIN));

const MAX_CSV_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_CSV_MIMES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain",
  "application/octet-stream",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CSV_SIZE_BYTES,
    files: 1,
  },
});

function handleCsvUpload(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        next(
          new AppError(422, "Ukuran file CSV melebihi batas maksimal 2MB", [
            { field: "file", message: "Maksimal ukuran file adalah 2MB" },
          ])
        );
        return;
      }
      next(
        new AppError(422, `Upload file gagal: ${err.message}`, [
          { field: "file", message: err.message },
        ])
      );
      return;
    }
    next(err);
  });
}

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

const roleSchema = z.enum([Role.ADMIN, Role.WARGA, Role.MABA]);

const angkatanFieldSchema = z
  .number()
  .int("Angkatan harus berupa bilangan bulat")
  .min(MIN_ANGKATAN_YEAR, `Angkatan minimal ${MIN_ANGKATAN_YEAR}`)
  .max(MAX_ANGKATAN_YEAR, `Angkatan maksimal ${MAX_ANGKATAN_YEAR}`)
  .nullable()
  .optional();

const createUserSchema = z.object({
  nimNrp: z.string("NIM/NRP wajib diisi").trim().min(1, "NIM/NRP wajib diisi").max(50),
  nama: z.string("Nama wajib diisi").trim().min(1, "Nama wajib diisi").max(120),
  email: z
    .string("Email wajib diisi")
    .trim()
    .toLowerCase()
    .email("Format email tidak valid"),
  password: z
    .string("Password wajib diisi")
    .min(8, "Password minimal 8 karakter")
    .max(128),
  role: roleSchema,
  angkatan: angkatanFieldSchema,
  kelompokId: z.number().int().positive().nullable().optional(),
  noKontak: z.string().trim().max(30).nullable().optional(),
});

const updateUserSchema = z
  .object({
    nimNrp: z.string().trim().min(1, "NIM/NRP wajib diisi").max(50).optional(),
    nama: z.string().trim().min(1, "Nama wajib diisi").max(120).optional(),
    email: z.string().trim().toLowerCase().email("Format email tidak valid").optional(),
    password: z.string().min(8, "Password minimal 8 karakter").max(128).optional(),
    role: roleSchema.optional(),
    angkatan: angkatanFieldSchema,
    kelompokId: z.number().int().positive().nullable().optional(),
    noKontak: z.string().trim().max(30).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

const emailValidator = z.string().email();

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

// GET /api/v1/admin/users?role=WARGA&kelompokId=&angkatan=&search=
adminUsersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    let roleFilter: Role | undefined;
    if (typeof req.query.role === "string" && req.query.role.trim() !== "") {
      const upper = req.query.role.trim().toUpperCase();
      const parsed = roleSchema.safeParse(upper);
      if (!parsed.success) {
        throw new AppError(422, "Filter role harus ADMIN, WARGA, atau MABA", [
          { field: "role", message: "Role tidak valid" },
        ]);
      }
      roleFilter = parsed.data;
    }

    let kelompokIdFilter: number | undefined;
    const rawKelompok = req.query.kelompokId ?? req.query.kelompok_id;
    if (rawKelompok !== undefined && String(rawKelompok).trim() !== "") {
      kelompokIdFilter = parseIntParam(String(rawKelompok), "kelompokId");
    }

    let angkatanFilter: number | undefined;
    if (typeof req.query.angkatan === "string" && req.query.angkatan.trim() !== "") {
      angkatanFilter = parseIntParam(req.query.angkatan, "angkatan");
    }

    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    const users = await prisma.user.findMany({
      where: {
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(kelompokIdFilter !== undefined ? { kelompokId: kelompokIdFilter } : {}),
        ...(angkatanFilter !== undefined ? { angkatan: angkatanFilter } : {}),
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

    return sendSuccess(res, users, "OK");
  })
);

// POST /api/v1/admin/users
adminUsersRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = createUserSchema.parse(req.body ?? {});

    await assertUniqueUserIdentifiers(body.nimNrp, body.email);
    const validKelompokId = await resolveAndValidateKelompokId(body.role, body.kelompokId);
    const validAngkatan = resolveWargaAngkatan(body.role, body.nimNrp, body.angkatan, true);

    const passwordHash = await Bun.password.hash(body.password, {
      algorithm: "bcrypt",
      cost: 10,
    });

    const created = await prisma.user.create({
      data: {
        nimNrp: body.nimNrp,
        nama: body.nama,
        email: body.email,
        passwordHash,
        role: body.role,
        angkatan: validAngkatan,
        kelompokId: validKelompokId,
        noKontak: body.noKontak ?? null,
      },
      select: userSelect,
    });

    return sendSuccess(res, created, "Akun pengguna berhasil dibuat", 201);
  })
);

// POST /api/v1/admin/users/import (multipart/form-data, field: file)
adminUsersRouter.post(
  "/import",
  handleCsvUpload,
  asyncHandler(async (req, res) => {
    const file = req.file;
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
            message: `Kolom wajib: nim_nrp, nama, email, role, password (opsional: angkatan, nama_kelompok, no_kontak)`,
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

    return sendSuccess(
      res,
      {
        imported,
        failed: errors.length,
        errors,
      },
      "Import CSV selesai diproses"
    );
  })
);

// PATCH /api/v1/admin/users/:id
adminUsersRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const body = updateUserSchema.parse(req.body ?? {});

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Akun pengguna tidak ditemukan");
    }

    const nextNim = body.nimNrp ?? existing.nimNrp;
    const nextEmail = body.email ?? existing.email;
    const nextRole = body.role ?? existing.role;

    if (body.nimNrp !== undefined || body.email !== undefined) {
      await assertUniqueUserIdentifiers(nextNim, nextEmail, id);
    }

    let nextKelompokId: number | null | undefined = undefined;
    if (body.kelompokId !== undefined) {
      nextKelompokId = await resolveAndValidateKelompokId(nextRole, body.kelompokId);
    } else if (nextRole !== Role.WARGA && existing.kelompokId !== null) {
      nextKelompokId = null;
    }

    let nextAngkatan: number | null | undefined = undefined;
    if (body.angkatan !== undefined) {
      nextAngkatan = resolveWargaAngkatan(nextRole, nextNim, body.angkatan, false);
    } else if (nextRole !== Role.WARGA && existing.angkatan !== null) {
      nextAngkatan = null;
    } else if (nextRole === Role.WARGA && existing.role !== Role.WARGA && existing.angkatan === null) {
      nextAngkatan = resolveWargaAngkatan(nextRole, nextNim, null, true);
    }

    let passwordHash: string | undefined;
    if (body.password !== undefined) {
      passwordHash = await Bun.password.hash(body.password, {
        algorithm: "bcrypt",
        cost: 10,
      });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(body.nimNrp !== undefined ? { nimNrp: body.nimNrp } : {}),
        ...(body.nama !== undefined ? { nama: body.nama } : {}),
        ...(body.email !== undefined ? { email: body.email } : {}),
        ...(body.role !== undefined ? { role: body.role } : {}),
        ...(body.noKontak !== undefined ? { noKontak: body.noKontak } : {}),
        ...(nextKelompokId !== undefined ? { kelompokId: nextKelompokId } : {}),
        ...(nextAngkatan !== undefined ? { angkatan: nextAngkatan } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      },
      select: userSelect,
    });

    return sendSuccess(res, updated, "Akun pengguna berhasil diperbarui");
  })
);

// DELETE /api/v1/admin/users/:id
adminUsersRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");

    if (req.user?.id === id) {
      throw new AppError(400, "Tidak dapat menghapus akun Anda sendiri");
    }

    const existing = await prisma.user.findUnique({
      where: { id },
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

    const force = req.query.force === "true" || req.query.force === "1";

    if (totalHistory > 0 && !force) {
      const rincian = [
        counts.ketersediaanDimiliki > 0
          ? `${counts.ketersediaanDimiliki} ketersediaan`
          : null,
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
      const actorId = req.user!.id;

      await prisma.$transaction(async (tx) => {
        const keterOwned = await tx.ketersediaanMingguan.findMany({
          where: { ownerWargaId: id },
          select: { id: true },
        });
        const keterOwnedIds = keterOwned.map((k) => k.id);

        const pertemuan = await tx.pertemuanMit.findMany({
          where: {
            OR: [
              { diajukanOlehId: id },
              { pesertaMaba: { some: { mabaId: id } } },
              { pesertaWarga: { some: { wargaId: id } } },
              ...(keterOwnedIds.length > 0
                ? [{ ketersediaanId: { in: keterOwnedIds } }]
                : []),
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
          where: { OR: [{ mabaId: id }, { wargaId: id }] },
        });
        await tx.pertemuanMaba.deleteMany({ where: { mabaId: id } });
        await tx.pertemuanWarga.deleteMany({ where: { wargaId: id } });

        await tx.ketersediaanWarga.deleteMany({ where: { wargaId: id } });
        if (keterOwnedIds.length > 0) {
          await tx.ketersediaanMingguan.deleteMany({
            where: { id: { in: keterOwnedIds } },
          });
        }
        await tx.ketersediaanMingguan.updateMany({
          where: { updatedById: id },
          data: { updatedById: actorId },
        });

        await tx.kelompokWarga.updateMany({
          where: { picUserId: id },
          data: { picUserId: null },
        });

        await tx.user.delete({ where: { id } });
      });

      return sendSuccess(
        res,
        { id, force: true },
        "Akun pengguna beserta data terkait berhasil dihapus"
      );
    }

    await prisma.user.delete({ where: { id } });
    return sendSuccess(res, { id }, "Akun pengguna berhasil dihapus");
  })
);
