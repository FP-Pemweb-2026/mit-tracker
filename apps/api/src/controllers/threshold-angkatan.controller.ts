import type { Request, Response } from "express";
import { parseIntParam, sendSuccess } from "../lib/http";
import {
  createThresholdAngkatan,
  deleteThresholdAngkatan,
  listThresholdsWithStats,
  updateThresholdAngkatan,
} from "../services/threshold-angkatan.service";
import {
  createThresholdSchema,
  updateThresholdSchema,
} from "../validators/threshold-angkatan.validator";

export async function getThresholdAngkatanList(_req: Request, res: Response) {
  const data = await listThresholdsWithStats();
  return sendSuccess(res, data, "OK");
}

export async function postThresholdAngkatan(req: Request, res: Response) {
  const body = createThresholdSchema.parse(req.body ?? {});
  const created = await createThresholdAngkatan(body);
  return sendSuccess(res, created, "Threshold angkatan berhasil ditambahkan", 201);
}

export async function patchThresholdAngkatan(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = updateThresholdSchema.parse(req.body ?? {});
  const updated = await updateThresholdAngkatan(id, body);
  return sendSuccess(res, updated, "Threshold angkatan berhasil diperbarui");
}

export async function deleteThresholdAngkatanHandler(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const result = await deleteThresholdAngkatan(id);
  return sendSuccess(res, result, "Threshold angkatan berhasil dihapus");
}
