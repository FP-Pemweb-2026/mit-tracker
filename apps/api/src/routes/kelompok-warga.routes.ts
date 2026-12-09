import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { AppError, asyncHandler, parseIntParam, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const kelompokWargaPublicRouter = Router();
export const kelompokWargaAdminRouter = Router();

const createKelompokSchema = z.object({
  namaKelompok: z
    .string("Nama kelompok wajib diisi")
    .trim()
    .min(1, "Nama kelompok wajib diisi")
    .max(100, "Nama kelompok maksimal 100 karakter"),
  deskripsi: z
    .string()
    .trim()
    .max(500, "Deskripsi maksimal 500 karakter")
    .optional()
    .nullable(),
  targetMinKomposisi: z
    .number("Target minimal komposisi harus berupa angka")
    .int("Target minimal komposisi harus berupa bilangan bulat")
    .min(0, "Target minimal komposisi minimal 0"),
});

const updateKelompokSchema = createKelompokSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Minimal satu field harus diisi untuk diperbarui" }
);

const mapMembersSchema = z.object({
  wargaIds: z
    .array(z.number().int("ID warga harus bilangan bulat").positive("ID warga tidak valid"))
    .default([]),
  mode: z.enum(["set", "add"]).optional().default("set"),
});

async function listKelompokWarga() {
  const rows = await prisma.kelompokWarga.findMany({
    orderBy: [{ namaKelompok: "asc" }],
    include: {
      _count: {
        select: {
          warga: {
            where: { role: Role.WARGA },
          },
        },
      },
    },
  });

  return rows.map((k) => ({
    id: k.id,
    namaKelompok: k.namaKelompok,
    deskripsi: k.deskripsi,
    targetMinKomposisi: k.targetMinKomposisi,
    jumlahWarga: k._count.warga,
  }));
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

// GET /api/v1/kelompok-warga (Auth: Semua Role)
kelompokWargaPublicRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const data = await listKelompokWarga();
    return sendSuccess(res, data, "OK");
  })
);

// GET /api/v1/admin/kelompok-warga (Auth: ADMIN — alias konsisten dengan AC)
kelompokWargaAdminRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await listKelompokWarga();
    return sendSuccess(res, data, "OK");
  })
);

// POST /api/v1/admin/kelompok-warga (Auth: ADMIN)
kelompokWargaAdminRouter.post(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const body = createKelompokSchema.parse(req.body ?? {});
    await assertUniqueNamaKelompok(body.namaKelompok);

    const created = await prisma.kelompokWarga.create({
      data: {
        namaKelompok: body.namaKelompok,
        deskripsi: body.deskripsi ?? null,
        targetMinKomposisi: body.targetMinKomposisi,
      },
    });

    return sendSuccess(
      res,
      {
        id: created.id,
        namaKelompok: created.namaKelompok,
        deskripsi: created.deskripsi,
        targetMinKomposisi: created.targetMinKomposisi,
        jumlahWarga: 0,
      },
      "Kelompok warga berhasil dibuat",
      201
    );
  })
);

// PATCH /api/v1/admin/kelompok-warga/:id (Auth: ADMIN)
kelompokWargaAdminRouter.patch(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const body = updateKelompokSchema.parse(req.body ?? {});

    const existing = await prisma.kelompokWarga.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Kelompok warga tidak ditemukan");
    }

    if (body.namaKelompok !== undefined) {
      await assertUniqueNamaKelompok(body.namaKelompok, id);
    }

    const updated = await prisma.kelompokWarga.update({
      where: { id },
      data: {
        ...(body.namaKelompok !== undefined ? { namaKelompok: body.namaKelompok } : {}),
        ...(body.deskripsi !== undefined ? { deskripsi: body.deskripsi } : {}),
        ...(body.targetMinKomposisi !== undefined
          ? { targetMinKomposisi: body.targetMinKomposisi }
          : {}),
      },
      include: {
        _count: {
          select: {
            warga: {
              where: { role: Role.WARGA },
            },
          },
        },
      },
    });

    return sendSuccess(
      res,
      {
        id: updated.id,
        namaKelompok: updated.namaKelompok,
        deskripsi: updated.deskripsi,
        targetMinKomposisi: updated.targetMinKomposisi,
        jumlahWarga: updated._count.warga,
      },
      "Kelompok warga berhasil diperbarui"
    );
  })
);

// DELETE /api/v1/admin/kelompok-warga/:id (Auth: ADMIN)
kelompokWargaAdminRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");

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
    return sendSuccess(res, { id }, "Kelompok warga berhasil dihapus");
  })
);

// PATCH /api/v1/admin/kelompok-warga/:id/members (Auth: ADMIN)
kelompokWargaAdminRouter.patch(
  "/:id/members",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const { wargaIds, mode } = mapMembersSchema.parse(req.body ?? {});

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
    });

    const members = await prisma.user.findMany({
      where: { kelompokId: id, role: Role.WARGA },
      orderBy: [{ nama: "asc" }],
      select: {
        id: true,
        nimNrp: true,
        nama: true,
        email: true,
        noKontak: true,
      },
    });

    return sendSuccess(
      res,
      {
        id: kelompok.id,
        namaKelompok: kelompok.namaKelompok,
        jumlahWarga: members.length,
        members,
      },
      "Pemetaan warga berhasil diperbarui"
    );
  })
);
