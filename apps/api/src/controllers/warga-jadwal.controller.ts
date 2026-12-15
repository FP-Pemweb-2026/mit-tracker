import type { Request, Response } from "express";
import { sendSuccess } from "../lib/http";
import {
  getWargaKetersediaan,
  searchWargaDirectoryForUser,
  upsertWargaKetersediaan,
} from "../services/warga-jadwal.service";
import { parseOptionalPositiveInt } from "../validators/common.validator";
import { upsertKetersediaanSchema } from "../validators/warga-jadwal.validator";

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

  const data = await searchWargaDirectoryForUser(req.user!.id, search, excludeOwnGroup);
  return sendSuccess(res, data, "OK");
}
