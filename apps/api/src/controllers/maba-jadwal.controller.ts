import type { Request, Response } from "express";
import { AppError, sendSuccess } from "../lib/http";
import {
  listMabaJadwal,
  type MabaJadwalSortBy,
  type SortOrder,
} from "../services/maba-jadwal.service";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (text === "") return undefined;
  if (!/^\d+$/.test(text)) {
    throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus berupa bilangan bulat positif` },
    ]);
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus berupa bilangan bulat positif` },
    ]);
  }
  return value;
}

function parseOptionalIsoDate(raw: unknown, fieldName: string): Date | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (text === "") return undefined;
  if (!ISO_DATE_RE.test(text)) {
    throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: "Format tanggal harus YYYY-MM-DD" },
    ]);
  }
  const parsed = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: "Tanggal tidak valid" },
    ]);
  }
  return parsed;
}

function parseOptionalBoolean(raw: unknown, fieldName: string): boolean | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim().toLowerCase();
  if (text === "") return undefined;
  if (text === "true") return true;
  if (text === "false") return false;
  throw new AppError(400, `Parameter ${fieldName} tidak valid`, [
    { field: fieldName, message: `${fieldName} harus bernilai true atau false` },
  ]);
}

function parseOptionalSortBy(raw: unknown): MabaJadwalSortBy | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (text === "") return undefined;
  if (text === "tanggal" || text === "kuotaMaks" || text === "sisaKuota") {
    return text;
  }
  throw new AppError(400, "Parameter sortBy tidak valid", [
    { field: "sortBy", message: "sortBy harus salah satu dari tanggal, kuotaMaks, atau sisaKuota" },
  ]);
}

function parseOptionalSortOrder(raw: unknown): SortOrder | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim().toLowerCase();
  if (text === "") return undefined;
  if (text === "asc" || text === "desc") {
    return text;
  }
  throw new AppError(400, "Parameter sortOrder tidak valid", [
    { field: "sortOrder", message: "sortOrder harus bernilai asc atau desc" },
  ]);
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
  const tanggal = parseOptionalIsoDate(req.query.tanggal, "tanggal");
  const searchRaw = req.query.search;
  const search = typeof searchRaw === "string" ? searchRaw.trim() || undefined : undefined;
  const onlyAvailable = parseOptionalBoolean(
    req.query.onlyAvailable ?? req.query.only_available,
    "onlyAvailable"
  );
  const sortBy = parseOptionalSortBy(req.query.sortBy);
  const sortOrder = parseOptionalSortOrder(req.query.sortOrder);
  const page = parseOptionalPositiveInt(req.query.page, "page");
  const limit = parseOptionalPositiveInt(req.query.limit, "limit");

  if (limit !== undefined && limit > 100) {
    throw new AppError(400, "Parameter limit tidak valid", [
      { field: "limit", message: "limit maksimal adalah 100" },
    ]);
  }

  const data = await listMabaJadwal(req.user!.id, {
    mingguId,
    kelompokId,
    tanggal,
    search,
    onlyAvailable,
    sortBy,
    sortOrder,
    page,
    limit,
  });

  return sendSuccess(res, data, "OK");
}
