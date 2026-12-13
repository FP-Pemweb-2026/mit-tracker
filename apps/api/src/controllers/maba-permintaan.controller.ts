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

const createPermintaanSchema = z.object({
  jadwalId: z
    .number("jadwalId wajib berupa angka")
    .int("jadwalId harus bilangan bulat")
    .positive("jadwalId harus lebih dari 0"),
  catatanMaba: z.string().trim().max(1000).nullable().optional(),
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
