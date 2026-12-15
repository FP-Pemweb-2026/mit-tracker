import type { Request, Response } from "express";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  createKelompokWarga,
  deleteKelompokWarga,
  getMyKelompokWarga,
  listKelompokWarga,
  mapKelompokMembers,
  updateKelompokWarga,
  updateOwnKelompokWarga,
} from "../services/kelompok-warga.service";
import {
  createKelompokSchema,
  mapMembersSchema,
  updateKelompokSchema,
  updateOwnKelompokSchema,
} from "../validators/kelompok-warga.validator";

export async function getKelompokWargaList(_req: Request, res: Response) {
  const data = await listKelompokWarga();
  return sendSuccess(res, data, "OK");
}

export async function getMyKelompokWargaHandler(req: Request, res: Response) {
  const result = await getMyKelompokWarga(req.user!.kelompokId);
  return sendSuccess(res, result.data, result.message);
}

export async function patchMyKelompokWargaHandler(req: Request, res: Response) {
  if (
    req.body &&
    typeof req.body === "object" &&
    "namaKelompok" in (req.body as Record<string, unknown>)
  ) {
    throw new AppError(400, "Nama kelompok tidak dapat diubah oleh warga", [
      {
        field: "namaKelompok",
        message: "Hanya admin yang dapat mengubah nama kelompok",
      },
    ]);
  }

  const body = updateOwnKelompokSchema.parse(req.body ?? {});
  const updated = await updateOwnKelompokWarga(req.user!.kelompokId, body);
  return sendSuccess(res, updated, "Detail kelompok berhasil diperbarui");
}

export async function postKelompokWarga(req: Request, res: Response) {
  const body = createKelompokSchema.parse(req.body ?? {});
  const created = await createKelompokWarga(body);
  return sendSuccess(res, created, "Kelompok warga berhasil dibuat", 201);
}

export async function patchKelompokWarga(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = updateKelompokSchema.parse(req.body ?? {});
  const updated = await updateKelompokWarga(id, body);
  return sendSuccess(res, updated, "Kelompok warga berhasil diperbarui");
}

export async function deleteKelompokWargaHandler(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const result = await deleteKelompokWarga(id);
  return sendSuccess(res, result, "Kelompok warga berhasil dihapus");
}

export async function patchKelompokMembers(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = mapMembersSchema.parse(req.body ?? {});
  const result = await mapKelompokMembers(id, body);
  return sendSuccess(res, result, "Pemetaan warga berhasil diperbarui");
}
