import type { Request, Response } from "express";
import { MAX_ANGKATAN_YEAR, MIN_ANGKATAN_YEAR } from "../lib/angkatan";
import { AppError, sendSuccess } from "../lib/http";
import {
  listMabaKetersediaan,
  searchMabaDirectory,
} from "../services/maba-jadwal.service";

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

export async function getMabaJadwalList(req: Request, res: Response) {
  const mingguId = parseOptionalPositiveInt(
    req.query.mingguId ?? req.query.minggu_id,
    "mingguId"
  );
  const kelompokId = parseOptionalPositiveInt(
    req.query.kelompokId ?? req.query.kelompok_id,
    "kelompokId"
  );
  const angkatan = parseOptionalPositiveInt(req.query.angkatan, "angkatan");
  if (
    angkatan !== undefined &&
    (angkatan < MIN_ANGKATAN_YEAR || angkatan > MAX_ANGKATAN_YEAR)
  ) {
    throw new AppError(400, "Parameter angkatan tidak valid", [
      {
        field: "angkatan",
        message: `Angkatan harus antara ${MIN_ANGKATAN_YEAR}–${MAX_ANGKATAN_YEAR}`,
      },
    ]);
  }

  const limit = parseOptionalPositiveInt(req.query.limit, "limit");
  if (limit !== undefined && limit > 100) {
    throw new AppError(400, "Parameter limit tidak valid", [
      { field: "limit", message: "limit maksimal adalah 100" },
    ]);
  }

  const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;

  const data = await listMabaKetersediaan(req.user!.id, {
    mingguId,
    angkatan,
    kelompokId,
    search,
    limit,
  });

  return sendSuccess(res, data, "OK");
}

export async function getMabaDirectoryHandler(req: Request, res: Response) {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const data = await searchMabaDirectory(req.user!.id, search);
  return sendSuccess(res, data, "OK");
}
