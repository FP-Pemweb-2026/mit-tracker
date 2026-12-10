import type { Request, Response } from "express";
import { z } from "zod";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  createWargaJadwal,
  deleteWargaJadwal,
  listWargaJadwal,
  updateWargaJadwal,
} from "../services/warga-jadwal.service";

const createJadwalSchema = z.object({
  mingguId: z
    .number("mingguId wajib berupa angka")
    .int("mingguId harus bilangan bulat")
    .positive("mingguId harus lebih dari 0"),
  tanggal: z.string("tanggal wajib diisi").trim(),
  jamMulai: z.string("jamMulai wajib diisi").trim(),
  jamSelesai: z.string("jamSelesai wajib diisi").trim(),
  kuotaMaks: z
    .number("kuotaMaks wajib berupa angka")
    .int("kuotaMaks harus bilangan bulat")
    .min(1, "kuotaMaks minimal 1"),
  lokasiDefault: z.string().trim().max(255).nullable().optional(),
  gmapsUrlDefault: z.string().trim().max(500).nullable().optional(),
  catatanSlot: z.string().trim().max(1000).nullable().optional(),
});

const updateJadwalSchema = z
  .object({
    mingguId: z.number().int().positive().optional(),
    tanggal: z.string().trim().optional(),
    jamMulai: z.string().trim().optional(),
    jamSelesai: z.string().trim().optional(),
    kuotaMaks: z.number().int().min(1, "kuotaMaks minimal 1").optional(),
    lokasiDefault: z.string().trim().max(255).nullable().optional(),
    gmapsUrlDefault: z.string().trim().max(500).nullable().optional(),
    catatanSlot: z.string().trim().max(1000).nullable().optional(),
    status: z.enum(["OPEN", "CLOSED"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

function parseOptionalMingguId(raw: unknown): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (text === "") return undefined;
  if (!/^\d+$/.test(text) || Number(text) <= 0) {
    throw new AppError(400, "Parameter mingguId tidak valid", [
      { field: "mingguId", message: "mingguId harus berupa bilangan bulat positif" },
    ]);
  }
  return Number(text);
}

export async function getWargaJadwalList(req: Request, res: Response) {
  const mingguId = parseOptionalMingguId(req.query.mingguId ?? req.query.minggu_id);
  const data = await listWargaJadwal(req.user!.id, mingguId);
  return sendSuccess(res, data, "OK");
}

export async function postWargaJadwal(req: Request, res: Response) {
  const body = createJadwalSchema.parse(req.body ?? {});
  const data = await createWargaJadwal(req.user!.id, body);
  return sendSuccess(res, data, "Jadwal ketersediaan berhasil dibuat", 201);
}

export async function patchWargaJadwal(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = updateJadwalSchema.parse(req.body ?? {});
  const data = await updateWargaJadwal(req.user!.id, id, body);
  return sendSuccess(res, data, "Jadwal ketersediaan berhasil diperbarui");
}

export async function removeWargaJadwal(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const data = await deleteWargaJadwal(req.user!.id, id);
  return sendSuccess(res, data, "Jadwal ketersediaan berhasil dihapus");
}
