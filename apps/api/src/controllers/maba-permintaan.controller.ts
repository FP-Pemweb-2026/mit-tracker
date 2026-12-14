import { PermintaanStatus } from "@prisma/client";
import type { Request, Response } from "express";
import { z } from "zod";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  cancelMabaPermintaan,
  createMabaPermintaan,
  listMabaPermintaan,
} from "../services/maba-permintaan.service";

const VALID_STATUSES = new Set<string>(Object.values(PermintaanStatus));
const HH_MM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const createPermintaanSchema = z.object({
  ketersediaanId: z
    .number("ketersediaanId wajib berupa angka")
    .int("ketersediaanId harus bilangan bulat")
    .positive("ketersediaanId harus lebih dari 0"),
  tanggalUsulan: z
    .string("tanggalUsulan wajib diisi")
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggalUsulan harus YYYY-MM-DD"),
  jamMulaiUsulan: z
    .string("jamMulaiUsulan wajib diisi")
    .trim()
    .regex(HH_MM_RE, "Format jamMulaiUsulan harus HH:MM"),
  jamSelesaiUsulan: z
    .string("jamSelesaiUsulan wajib diisi")
    .trim()
    .regex(HH_MM_RE, "Format jamSelesaiUsulan harus HH:MM"),
  lokasiUsulan: z.string().trim().max(255).nullable().optional(),
  catatanMaba: z.string().trim().max(1000).nullable().optional(),
  mabaIds: z
    .array(z.number().int("mabaId harus bilangan bulat").positive("mabaId tidak valid"))
    .optional(),
});

const cancelPermintaanSchema = z.object({
  alasan: z.string().trim().max(1000).nullable().optional(),
});

function parseOptionalStatus(raw: unknown): PermintaanStatus | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim().toUpperCase();
  if (text === "") return undefined;
  if (!VALID_STATUSES.has(text)) {
    throw new AppError(400, "Parameter status tidak valid", [
      {
        field: "status",
        message: "status harus salah satu dari PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED",
      },
    ]);
  }
  return text as PermintaanStatus;
}

function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (text === "") return undefined;
  if (!/^\d+$/.test(text) || Number(text) <= 0) {
    throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus berupa bilangan bulat positif` },
    ]);
  }
  return Number(text);
}

export async function postMabaPermintaan(req: Request, res: Response) {
  const body = createPermintaanSchema.parse(req.body ?? {});
  const data = await createMabaPermintaan(req.user!.id, body);
  return sendSuccess(res, data, "Permintaan MIT berhasil diajukan", 201);
}

export async function getMabaPermintaanList(req: Request, res: Response) {
  const status = parseOptionalStatus(req.query.status);
  const mingguId = parseOptionalPositiveInt(
    req.query.mingguId ?? req.query.minggu_id,
    "mingguId"
  );
  const data = await listMabaPermintaan(req.user!.id, { status, mingguId });
  return sendSuccess(res, data, "OK");
}

export async function patchCancelMabaPermintaan(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = cancelPermintaanSchema.parse(req.body ?? {});
  const data = await cancelMabaPermintaan(req.user!.id, id, body);
  return sendSuccess(res, data, "Permintaan MIT berhasil dibatalkan");
}
