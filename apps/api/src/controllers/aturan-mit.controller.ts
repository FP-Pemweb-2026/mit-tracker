import type { Request, Response } from "express";
import { sendSuccess } from "../lib/http";
import { getAturanMitConfig, updateAturanMitConfig } from "../services/aturan-mit.service";
import { updateAturanSchema } from "../validators/aturan-mit.validator";

export async function getAturanMitHandler(_req: Request, res: Response) {
  const config = await getAturanMitConfig();
  return sendSuccess(res, config, "OK");
}

export async function patchAturanMitHandler(req: Request, res: Response) {
  const body = updateAturanSchema.parse(req.body ?? {});
  const updated = await updateAturanMitConfig(body);
  return sendSuccess(res, updated, "Aturan warning MIT berhasil diperbarui");
}
