import type { Request, Response } from "express";
import { z } from "zod";
import { AppError, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import {
  getWargaKetersediaan,
  searchWargaDirectory,
  upsertWargaKetersediaan,
} from "../services/warga-jadwal.service";

const upsertKetersediaanSchema = z.object({
  mingguId: z
    .number("mingguId wajib berupa angka")
    .int("mingguId harus bilangan bulat")
    .positive("mingguId harus lebih dari 0"),
  isAvailable: z.boolean("isAvailable wajib berupa boolean"),
  catatanKetersediaan: z.string().trim().max(1500).nullable().optional(),
  lokasiDefault: z.string().trim().max(255).nullable().optional(),
  gmapsUrlDefault: z.string().trim().max(500).nullable().optional(),
  wargaIds: z
    .array(z.number().int("wargaId harus bilangan bulat").positive("wargaId tidak valid"))
    .default([]),
});

function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (text === "") return undefined;
  if (!/^\d+$/.test(text) || Number(text) <= 0) {
    throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus bilangan bulat positif` },
    ]);
  }
  return Number(text);
}

export async function getWargaKetersediaanHandler(req: Request, res: Response) {
  const mingguId = parseOptionalPositiveInt(
    req.query.mingguId ?? req.query.minggu_id,
    "mingguId"
  );
  const data = await getWargaKetersediaan(req.user!.id, mingguId);
  return sendSuccess(res, data, "OK");
}

export async function putWargaKetersediaanHandler(req: Request, res: Response) {
  const body = upsertKetersediaanSchema.parse(req.body ?? {});
  const data = await upsertWargaKetersediaan(req.user!.id, body);
  return sendSuccess(res, data, "Ketersediaan mingguan berhasil diperbarui");
}

export async function getWargaDirectoryHandler(req: Request, res: Response) {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const excludeOwnGroup =
    String(req.query.excludeOwnGroup ?? "").toLowerCase() === "true";

  let excludeKelompokId: number | null | undefined = undefined;
  if (excludeOwnGroup) {
    const me = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { kelompokId: true },
    });
    excludeKelompokId = me?.kelompokId ?? null;
  }

  const data = await searchWargaDirectory(search, excludeKelompokId);
  return sendSuccess(res, data, "OK");
}
