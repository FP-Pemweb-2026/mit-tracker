import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { getAturanMitConfig } from "../lib/angkatan";
import { asyncHandler, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const aturanMitPublicRouter = Router();
export const aturanMitAdminRouter = Router();

const HH_MM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const updateAturanSchema = z
  .object({
    warnMaxMabaPerForum: z
      .number()
      .int("Maksimal maba per forum harus bilangan bulat")
      .min(1, "Minimal 1 maba per forum")
      .max(50, "Maksimal 50")
      .optional(),
    warnMaxMabaPerWargaMinggu: z
      .number()
      .int("Maksimal maba per warga/minggu harus bilangan bulat")
      .min(1, "Minimal 1 maba per warga/minggu")
      .max(100, "Maksimal 100")
      .optional(),
    warnJamSelesaiMaks: z
      .string()
      .trim()
      .regex(HH_MM_RE, "Format jam selesai harus HH:MM (contoh 22:00)")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

// GET /api/v1/aturan (Auth: semua role)
aturanMitPublicRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const config = await getAturanMitConfig();
    return sendSuccess(res, config, "OK");
  })
);

// PATCH /api/v1/admin/aturan (Auth: ADMIN)
aturanMitAdminRouter.patch(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateAturanSchema.parse(req.body ?? {});
    await getAturanMitConfig();

    const updated = await prisma.aturanMit.update({
      where: { id: 1 },
      data: {
        ...(body.warnMaxMabaPerForum !== undefined
          ? { warnMaxMabaPerForum: body.warnMaxMabaPerForum }
          : {}),
        ...(body.warnMaxMabaPerWargaMinggu !== undefined
          ? { warnMaxMabaPerWargaMinggu: body.warnMaxMabaPerWargaMinggu }
          : {}),
        ...(body.warnJamSelesaiMaks !== undefined
          ? { warnJamSelesaiMaks: body.warnJamSelesaiMaks }
          : {}),
      },
      select: {
        id: true,
        warnMaxMabaPerForum: true,
        warnMaxMabaPerWargaMinggu: true,
        warnJamSelesaiMaks: true,
        updatedAt: true,
      },
    });

    return sendSuccess(res, updated, "Aturan warning MIT berhasil diperbarui");
  })
);
