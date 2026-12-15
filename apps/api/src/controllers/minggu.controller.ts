import type { Request, Response } from "express";
import { parseIntParam, sendSuccess } from "../lib/http";
import {
  createMinggu,
  deleteMinggu,
  listMinggu,
  updateMinggu,
} from "../services/minggu.service";
import { createMingguSchema, updateMingguSchema } from "../validators/minggu.validator";

export async function getMingguList(_req: Request, res: Response) {
  const data = await listMinggu();
  return sendSuccess(res, data, "OK");
}

export async function postMinggu(req: Request, res: Response) {
  const body = createMingguSchema.parse(req.body ?? {});
  const created = await createMinggu(body);
  return sendSuccess(res, created, "Periode minggu berhasil dibuat", 201);
}

export async function patchMinggu(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = updateMingguSchema.parse(req.body ?? {});
  const updated = await updateMinggu(id, body);
  return sendSuccess(res, updated, "Periode minggu berhasil diperbarui");
}

export async function deleteMingguHandler(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const result = await deleteMinggu(id);
  return sendSuccess(res, result, "Periode minggu berhasil dihapus");
}
