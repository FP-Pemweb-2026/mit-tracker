import { PermintaanStatus } from "@prisma/client";
import type { Request, Response } from "express";
import { z } from "zod";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  approveWargaPermintaan,
  cancelWargaPermintaan,
  completeWargaPermintaan,
  listWargaPermintaan,
  rejectWargaPermintaan,
} from "../services/warga-permintaan.service";

const VALID_STATUSES = new Set<string>(Object.values(PermintaanStatus));

const approvePermintaanSchema = z.object({
  waktuPertemuanFinal: z
    .string("waktuPertemuanFinal wajib diisi")
    .trim()
    .min(1, "waktuPertemuanFinal wajib diisi"),
  lokasiFinal: z
    .string("lokasiFinal wajib diisi")
    .trim()
    .min(1, "lokasiFinal wajib diisi")
    .max(255, "lokasiFinal maksimal 255 karakter"),
  gmapsUrlFinal: z.string().trim().max(500).nullable().optional(),
  catatanWarga: z.string().trim().max(1000).nullable().optional(),
  wargaIds: z
    .array(z.number().int("wargaId harus bilangan bulat").positive("wargaId tidak valid"))
    .optional(),
});

const rejectPermintaanSchema = z.object({
  alasan: z
    .string("alasan penolakan wajib diisi")
    .trim()
    .min(1, "alasan penolakan wajib diisi")
    .max(1000, "alasan penolakan maksimal 1000 karakter"),
});

const completePermintaanSchema = z.object({
  mabaIds: z
    .array(z.number().int("mabaId harus bilangan bulat").positive("mabaId tidak valid"))
    .optional(),
  useSavedSignature: z.boolean().optional(),
  ttdDigitalUrl: z.string().trim().nullable().optional(),
  saveAsDefault: z.boolean().optional(),
  wargaIdOverride: z.number().int().positive().optional(),
});

const cancelWargaPermintaanSchema = z.object({
  alasan: z
    .string("alasan pembatalan wajib diisi")
    .trim()
    .min(1, "alasan pembatalan wajib diisi")
    .max(1000, "alasan pembatalan maksimal 1000 karakter"),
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

export async function getWargaPermintaanList(req: Request, res: Response) {
  const status = parseOptionalStatus(req.query.status);
  const mingguId = parseOptionalPositiveInt(
    req.query.mingguId ?? req.query.minggu_id,
    "mingguId"
  );
  const data = await listWargaPermintaan(req.user!.id, { status, mingguId });
  return sendSuccess(res, data, "OK");
}

export async function patchApproveWargaPermintaan(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = approvePermintaanSchema.parse(req.body ?? {});
  const data = await approveWargaPermintaan(req.user!.id, id, body);
  return sendSuccess(res, data, "Permintaan MIT berhasil disetujui");
}

export async function patchRejectWargaPermintaan(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = rejectPermintaanSchema.parse(req.body ?? {});
  const data = await rejectWargaPermintaan(req.user!.id, id, body);
  return sendSuccess(res, data, "Permintaan MIT berhasil ditolak");
}

export async function patchCompleteWargaPermintaan(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = completePermintaanSchema.parse(req.body ?? {});
  const data = await completeWargaPermintaan(
    { id: req.user!.id, role: req.user!.role },
    id,
    body
  );
  return sendSuccess(res, data, "Pertemuan MIT berhasil dikonfirmasi selesai");
}

export async function patchCancelWargaPermintaan(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = cancelWargaPermintaanSchema.parse(req.body ?? {});
  const data = await cancelWargaPermintaan(req.user!.id, id, body);
  return sendSuccess(res, data, "Jadwal MIT berhasil dibatalkan");
}
