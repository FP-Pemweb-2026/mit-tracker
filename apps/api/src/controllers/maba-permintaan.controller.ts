import type { Request, Response } from "express";
import { parseIntParam, sendSuccess } from "../lib/http";
import {
  cancelMabaPermintaan,
  createMabaPermintaan,
  listMabaPermintaan,
} from "../services/maba-permintaan.service";
import {
  parseOptionalPermintaanStatus,
  parseOptionalPositiveInt,
} from "../validators/common.validator";
import {
  cancelPermintaanSchema,
  createPermintaanSchema,
} from "../validators/maba-permintaan.validator";

export async function postMabaPermintaan(req: Request, res: Response) {
  const body = createPermintaanSchema.parse(req.body ?? {});
  const data = await createMabaPermintaan(req.user!.id, body);
  return sendSuccess(res, data, "Permintaan MIT berhasil diajukan", 201);
}

export async function getMabaPermintaanList(req: Request, res: Response) {
  const status = parseOptionalPermintaanStatus(req.query.status);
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
