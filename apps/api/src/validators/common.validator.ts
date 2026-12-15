import { PermintaanStatus, Role } from "@prisma/client";
import { z } from "zod";
import { MAX_ANGKATAN_YEAR, MIN_ANGKATAN_YEAR } from "../lib/angkatan";
import { AppError, parseIntParam } from "../lib/http";
import type { WargaStatusMinggu } from "../services/admin-reporting.service";

export const HH_MM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const VALID_PERMINTAAN_STATUSES = new Set<string>(Object.values(PermintaanStatus));

export const roleSchema = z.enum([Role.ADMIN, Role.WARGA, Role.MABA]);

export const angkatanFieldSchema = z
  .number()
  .int("Angkatan harus berupa bilangan bulat")
  .min(MIN_ANGKATAN_YEAR, `Angkatan minimal ${MIN_ANGKATAN_YEAR}`)
  .max(MAX_ANGKATAN_YEAR, `Angkatan maksimal ${MAX_ANGKATAN_YEAR}`)
  .nullable()
  .optional();

export function parseIsoDate(dateStr: string, fieldName: string): Date {
  if (!ISO_DATE_RE.test(dateStr)) {
    throw new AppError(422, `Format ${fieldName} harus YYYY-MM-DD`, [
      { field: fieldName, message: "Format tanggal harus YYYY-MM-DD" },
    ]);
  }
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateStr) {
    throw new AppError(422, `Tanggal ${fieldName} tidak valid`, [
      { field: fieldName, message: "Tanggal tidak valid" },
    ]);
  }
  return date;
}

export function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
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

export function parseOptionalIntQuery(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim();
  if (str === "") return undefined;
  return parseIntParam(str, fieldName);
}

export function parseOptionalBoolQuery(raw: unknown, fieldName: string): boolean | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim().toLowerCase();
  if (str === "") return undefined;
  if (str === "true" || str === "1" || str === "memenuhi" || str === "lengkap") return true;
  if (str === "false" || str === "0" || str === "belum" || str === "belum_memenuhi") return false;
  throw new AppError(422, `Parameter ${fieldName} harus berupa boolean (true/false)`, [
    { field: fieldName, message: "Nilai harus true atau false" },
  ]);
}

export function parseOptionalPermintaanStatus(raw: unknown): PermintaanStatus | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim().toUpperCase();
  if (text === "") return undefined;
  if (!VALID_PERMINTAAN_STATUSES.has(text)) {
    throw new AppError(400, "Parameter status tidak valid", [
      {
        field: "status",
        message: "status harus salah satu dari PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED",
      },
    ]);
  }
  return text as PermintaanStatus;
}

export function parseOptionalWargaStatus(raw: unknown): WargaStatusMinggu | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim().toUpperCase();
  if (str === "") return undefined;
  if (str === "OPEN" || str === "NOT_AVAILABLE" || str === "NOT_OPENED") {
    return str;
  }
  throw new AppError(
    422,
    "Parameter status harus OPEN, NOT_AVAILABLE, atau NOT_OPENED",
    [{ field: "status", message: "Harus OPEN, NOT_AVAILABLE, atau NOT_OPENED" }]
  );
}

export function parseExportFormat(raw: unknown): "csv" | "xlsx" {
  const fmt = String(raw ?? "csv").trim().toLowerCase();
  if (fmt === "" || fmt === "csv") return "csv";
  if (fmt === "xlsx" || fmt === "excel") return "xlsx";
  throw new AppError(422, "Format export harus 'csv' atau 'xlsx'", [
    { field: "format", message: "Gunakan format=csv atau format=xlsx" },
  ]);
}

export function parseNotificationLimit(raw: unknown): number {
  if (raw === undefined || raw === null) return 20;
  const text = String(raw).trim();
  if (text === "") return 20;
  if (!/^\d+$/.test(text)) {
    throw new AppError(400, "Parameter limit tidak valid", [
      { field: "limit", message: "limit harus berupa bilangan bulat antara 1 sampai 100" },
    ]);
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 1 || value > 100) {
    throw new AppError(400, "Parameter limit tidak valid", [
      { field: "limit", message: "limit harus berupa bilangan bulat antara 1 sampai 100" },
    ]);
  }
  return value;
}
