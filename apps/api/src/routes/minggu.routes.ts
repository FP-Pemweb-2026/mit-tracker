import { Role, type MingguMit } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { AppError, asyncHandler, parseIntParam, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const mingguPublicRouter = Router();
export const mingguAdminRouter = Router();

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDate(dateStr: string, fieldName: string): Date {
  if (!ISO_DATE_RE.test(dateStr)) {
    throw new AppError(422, `Format ${fieldName} harus YYYY-MM-DD`, [
      { field: fieldName, message: "Format tanggal harus YYYY-MM-DD" },
    ]);
  }
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateStr) {
    throw new AppError(422, `Tanggal ${fieldName} tidak valid`, [
      { field: fieldName, message: "Tanggal tidak valid" },
    ]);
  }
  return date;
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function serializeMinggu(m: MingguMit) {
  return {
    id: m.id,
    nomorMinggu: m.nomorMinggu,
    tanggalMulai: formatIsoDate(m.tanggalMulai),
    tanggalSelesai: formatIsoDate(m.tanggalSelesai),
    targetMinWarga: m.targetMinWarga,
    isActive: m.isActive,
  };
}

const createMingguSchema = z.object({
  nomorMinggu: z
    .number("Nomor minggu wajib berupa angka")
    .int("Nomor minggu harus bilangan bulat")
    .min(1, "Nomor minggu minimal 1"),
  tanggalMulai: z.string("Tanggal mulai wajib diisi").trim(),
  tanggalSelesai: z.string("Tanggal selesai wajib diisi").trim(),
  targetMinWarga: z
    .number("Target minimal warga harus berupa angka")
    .int("Target minimal warga harus bilangan bulat")
    .min(1, "Target minimal warga minimal 1")
    .optional()
    .default(8),
  isActive: z.boolean().optional().default(false),
});

const updateMingguSchema = z
  .object({
    nomorMinggu: z
      .number("Nomor minggu harus berupa angka")
      .int("Nomor minggu harus bilangan bulat")
      .min(1, "Nomor minggu minimal 1")
      .optional(),
    tanggalMulai: z.string().trim().optional(),
    tanggalSelesai: z.string().trim().optional(),
    targetMinWarga: z
      .number("Target minimal warga harus berupa angka")
      .int("Target minimal warga harus bilangan bulat")
      .min(1, "Target minimal warga minimal 1")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

async function assertNoDuplicateAndNoOverlap(
  nomorMinggu: number,
  startDate: Date,
  endDate: Date,
  excludeId?: number
) {
  const duplicateNomor = await prisma.mingguMit.findFirst({
    where: {
      nomorMinggu,
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (duplicateNomor) {
    throw new AppError(409, `Minggu ke-${nomorMinggu} sudah terdaftar`, [
      { field: "nomorMinggu", message: "Nomor minggu sudah digunakan" },
    ]);
  }

  const overlapping = await prisma.mingguMit.findFirst({
    where: {
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      tanggalMulai: { lte: endDate },
      tanggalSelesai: { gte: startDate },
    },
    select: {
      id: true,
      nomorMinggu: true,
      tanggalMulai: true,
      tanggalSelesai: true,
    },
  });

  if (overlapping) {
    throw new AppError(
      409,
      `Rentang tanggal bertabrakan dengan Minggu ${overlapping.nomorMinggu} (${formatIsoDate(
        overlapping.tanggalMulai
      )} s/d ${formatIsoDate(overlapping.tanggalSelesai)})`
    );
  }
}

async function listMinggu() {
  const rows = await prisma.mingguMit.findMany({
    orderBy: [{ nomorMinggu: "asc" }],
  });
  return rows.map(serializeMinggu);
}

// GET /api/v1/minggu (Auth: Semua Role)
mingguPublicRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const data = await listMinggu();
    return sendSuccess(res, data, "OK");
  })
);

// GET /api/v1/admin/minggu (Auth: ADMIN — alias)
mingguAdminRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await listMinggu();
    return sendSuccess(res, data, "OK");
  })
);

// POST /api/v1/admin/minggu (Auth: ADMIN)
mingguAdminRouter.post(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const body = createMingguSchema.parse(req.body ?? {});
    const startDate = parseIsoDate(body.tanggalMulai, "tanggalMulai");
    const endDate = parseIsoDate(body.tanggalSelesai, "tanggalSelesai");

    if (endDate < startDate) {
      throw new AppError(422, "Tanggal selesai tidak boleh lebih awal dari tanggal mulai", [
        { field: "tanggalSelesai", message: "Harus >= tanggalMulai" },
      ]);
    }

    await assertNoDuplicateAndNoOverlap(body.nomorMinggu, startDate, endDate);

    const created = await prisma.$transaction(async (tx) => {
      if (body.isActive) {
        await tx.mingguMit.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        });
      }

      return tx.mingguMit.create({
        data: {
          nomorMinggu: body.nomorMinggu,
          tanggalMulai: startDate,
          tanggalSelesai: endDate,
          targetMinWarga: body.targetMinWarga,
          isActive: body.isActive,
        },
      });
    });

    return sendSuccess(res, serializeMinggu(created), "Periode minggu berhasil dibuat", 201);
  })
);

// PATCH /api/v1/admin/minggu/:id (Auth: ADMIN)
mingguAdminRouter.patch(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const body = updateMingguSchema.parse(req.body ?? {});

    const existing = await prisma.mingguMit.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Periode minggu tidak ditemukan");
    }

    const nextNomor = body.nomorMinggu ?? existing.nomorMinggu;
    const nextStart =
      body.tanggalMulai !== undefined
        ? parseIsoDate(body.tanggalMulai, "tanggalMulai")
        : existing.tanggalMulai;
    const nextEnd =
      body.tanggalSelesai !== undefined
        ? parseIsoDate(body.tanggalSelesai, "tanggalSelesai")
        : existing.tanggalSelesai;

    if (nextEnd < nextStart) {
      throw new AppError(422, "Tanggal selesai tidak boleh lebih awal dari tanggal mulai", [
        { field: "tanggalSelesai", message: "Harus >= tanggalMulai" },
      ]);
    }

    await assertNoDuplicateAndNoOverlap(nextNomor, nextStart, nextEnd, id);

    const updated = await prisma.$transaction(async (tx) => {
      if (body.isActive === true) {
        await tx.mingguMit.updateMany({
          where: { id: { not: id }, isActive: true },
          data: { isActive: false },
        });
      }

      return tx.mingguMit.update({
        where: { id },
        data: {
          ...(body.nomorMinggu !== undefined ? { nomorMinggu: body.nomorMinggu } : {}),
          ...(body.tanggalMulai !== undefined ? { tanggalMulai: nextStart } : {}),
          ...(body.tanggalSelesai !== undefined ? { tanggalSelesai: nextEnd } : {}),
          ...(body.targetMinWarga !== undefined ? { targetMinWarga: body.targetMinWarga } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });
    });

    return sendSuccess(res, serializeMinggu(updated), "Periode minggu berhasil diperbarui");
  })
);

// DELETE /api/v1/admin/minggu/:id (Auth: ADMIN)
mingguAdminRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");

    const existing = await prisma.mingguMit.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            ketersediaanMingguan: true,
            pertemuanMit: true,
          },
        },
      },
    });

    if (!existing) {
      throw new AppError(404, "Periode minggu tidak ditemukan");
    }

    if (existing.isActive) {
      throw new AppError(
        409,
        `Tidak dapat menghapus Minggu ${existing.nomorMinggu} karena sedang berstatus aktif. Aktifkan minggu lain terlebih dahulu.`
      );
    }

    if (existing._count.ketersediaanMingguan > 0 || existing._count.pertemuanMit > 0) {
      throw new AppError(
        409,
        `Tidak dapat menghapus Minggu ${existing.nomorMinggu} karena sudah memiliki ${existing._count.ketersediaanMingguan} ketersediaan dan ${existing._count.pertemuanMit} pertemuan MIT.`
      );
    }

    await prisma.mingguMit.delete({ where: { id } });
    return sendSuccess(res, { id }, "Periode minggu berhasil dihapus");
  })
);
