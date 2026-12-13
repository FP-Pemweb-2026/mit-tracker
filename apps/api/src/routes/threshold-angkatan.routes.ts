import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { MAX_ANGKATAN_YEAR, MIN_ANGKATAN_YEAR } from "../lib/angkatan";
import { AppError, asyncHandler, parseIntParam, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const thresholdAngkatanPublicRouter = Router();
export const thresholdAngkatanAdminRouter = Router();

const createThresholdSchema = z.object({
  angkatan: z
    .number("Angkatan wajib berupa angka tahun")
    .int("Angkatan harus berupa bilangan bulat")
    .min(MIN_ANGKATAN_YEAR, `Angkatan minimal ${MIN_ANGKATAN_YEAR}`)
    .max(MAX_ANGKATAN_YEAR, `Angkatan maksimal ${MAX_ANGKATAN_YEAR}`),
  targetMinWarga: z
    .number("Target minimal warga wajib berupa angka")
    .int("Target minimal warga harus bilangan bulat")
    .min(0, "Target minimal warga minimal 0")
    .max(1000, "Target minimal warga maksimal 1000"),
});

const updateThresholdSchema = createThresholdSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

async function listThresholdsWithStats() {
  const [thresholds, wargaByAngkatan] = await Promise.all([
    prisma.thresholdAngkatan.findMany({
      orderBy: [{ angkatan: "asc" }],
    }),
    prisma.user.groupBy({
      by: ["angkatan"],
      where: { role: Role.WARGA, angkatan: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const wargaCountMap = new Map<number, number>();
  for (const row of wargaByAngkatan) {
    if (row.angkatan !== null) {
      wargaCountMap.set(row.angkatan, row._count._all);
    }
  }

  const items = thresholds.map((t) => ({
    id: t.id,
    angkatan: t.angkatan,
    targetMinWarga: t.targetMinWarga,
    jumlahWargaTerdaftar: wargaCountMap.get(t.angkatan) ?? 0,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }));

  const totalTargetWarga = items.reduce((acc, row) => acc + row.targetMinWarga, 0);

  return {
    totalTargetWarga,
    items,
  };
}

// GET /api/v1/threshold-angkatan (Auth: Semua Role)
thresholdAngkatanPublicRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const data = await listThresholdsWithStats();
    return sendSuccess(res, data, "OK");
  })
);

// GET /api/v1/admin/threshold-angkatan (Auth: ADMIN)
thresholdAngkatanAdminRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await listThresholdsWithStats();
    return sendSuccess(res, data, "OK");
  })
);

// POST /api/v1/admin/threshold-angkatan (Auth: ADMIN)
thresholdAngkatanAdminRouter.post(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const body = createThresholdSchema.parse(req.body ?? {});

    const existing = await prisma.thresholdAngkatan.findUnique({
      where: { angkatan: body.angkatan },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, `Threshold untuk angkatan ${body.angkatan} sudah terdaftar`, [
        { field: "angkatan", message: "Angkatan sudah memiliki aturan threshold" },
      ]);
    }

    const created = await prisma.thresholdAngkatan.create({
      data: {
        angkatan: body.angkatan,
        targetMinWarga: body.targetMinWarga,
      },
    });

    const jumlahWargaTerdaftar = await prisma.user.count({
      where: { role: Role.WARGA, angkatan: created.angkatan },
    });

    return sendSuccess(
      res,
      {
        id: created.id,
        angkatan: created.angkatan,
        targetMinWarga: created.targetMinWarga,
        jumlahWargaTerdaftar,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
      "Threshold angkatan berhasil ditambahkan",
      201
    );
  })
);

// PATCH /api/v1/admin/threshold-angkatan/:id (Auth: ADMIN)
thresholdAngkatanAdminRouter.patch(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const body = updateThresholdSchema.parse(req.body ?? {});

    const existing = await prisma.thresholdAngkatan.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Threshold angkatan tidak ditemukan");
    }

    if (body.angkatan !== undefined && body.angkatan !== existing.angkatan) {
      const dup = await prisma.thresholdAngkatan.findUnique({
        where: { angkatan: body.angkatan },
        select: { id: true },
      });
      if (dup) {
        throw new AppError(409, `Threshold untuk angkatan ${body.angkatan} sudah terdaftar`, [
          { field: "angkatan", message: "Angkatan sudah memiliki aturan threshold" },
        ]);
      }
    }

    const updated = await prisma.thresholdAngkatan.update({
      where: { id },
      data: {
        ...(body.angkatan !== undefined ? { angkatan: body.angkatan } : {}),
        ...(body.targetMinWarga !== undefined
          ? { targetMinWarga: body.targetMinWarga }
          : {}),
      },
    });

    const jumlahWargaTerdaftar = await prisma.user.count({
      where: { role: Role.WARGA, angkatan: updated.angkatan },
    });

    return sendSuccess(
      res,
      {
        id: updated.id,
        angkatan: updated.angkatan,
        targetMinWarga: updated.targetMinWarga,
        jumlahWargaTerdaftar,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
      "Threshold angkatan berhasil diperbarui"
    );
  })
);

// DELETE /api/v1/admin/threshold-angkatan/:id (Auth: ADMIN)
thresholdAngkatanAdminRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const existing = await prisma.thresholdAngkatan.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Threshold angkatan tidak ditemukan");
    }

    await prisma.thresholdAngkatan.delete({ where: { id } });
    return sendSuccess(res, { id }, "Threshold angkatan berhasil dihapus");
  })
);
