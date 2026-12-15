import type { Request, Response } from "express";
import { parseIntParam, sendSuccess } from "../lib/http";
import {
  approveWargaPermintaan,
  cancelWargaPermintaan,
  completeWargaPermintaan,
  listWargaPermintaan,
  rejectWargaPermintaan,
} from "../services/warga-permintaan.service";
import {
  parseOptionalPermintaanStatus,
  parseOptionalPositiveInt,
} from "../validators/common.validator";
import {
  approvePermintaanSchema,
  cancelWargaPermintaanSchema,
  completePermintaanSchema,
  rejectPermintaanSchema,
} from "../validators/warga-permintaan.validator";

export async function getWargaPermintaanList(req: Request, res: Response) {
  const status = parseOptionalPermintaanStatus(req.query.status);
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
