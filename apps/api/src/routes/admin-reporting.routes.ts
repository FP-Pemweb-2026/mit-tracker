import { Role } from "@prisma/client";
import { Router } from "express";
import { AppError, asyncHandler, parseIntParam, sendSuccess } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  getMonitoringWarga,
  getReportingMaba,
  getReportingMabaDetail,
  type WargaStatusMinggu,
} from "../services/admin-reporting.service";

export const adminReportingRouter = Router();

adminReportingRouter.use(requireAuth, requireRole(Role.ADMIN));

function parseOptionalIntQuery(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim();
  if (str === "") return undefined;
  return parseIntParam(str, fieldName);
}

function parseOptionalBoolQuery(raw: unknown, fieldName: string): boolean | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim().toLowerCase();
  if (str === "") return undefined;
  if (str === "true" || str === "1" || str === "memenuhi" || str === "lengkap") return true;
  if (str === "false" || str === "0" || str === "belum" || str === "belum_memenuhi") return false;
  throw new AppError(422, `Parameter ${fieldName} harus berupa boolean (true/false)`, [
    { field: fieldName, message: "Nilai harus true atau false" },
  ]);
}

function parseOptionalWargaStatus(raw: unknown): WargaStatusMinggu | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim().toUpperCase();
  if (str === "") return undefined;
  if (str === "OPEN" || str === "NOT_AVAILABLE" || str === "NOT_OPENED") {
    return str;
  }
  throw new AppError(
    422,
    "Parameter status harus salah satu dari OPEN, NOT_AVAILABLE, NOT_OPENED",
    [{ field: "status", message: "Harus OPEN, NOT_AVAILABLE, atau NOT_OPENED" }]
  );
}

// GET /api/v1/admin/monitoring/warga?mingguId=&kelompokId=&angkatan=&status=&search=
adminReportingRouter.get(
  "/monitoring/warga",
  asyncHandler(async (req, res) => {
    const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");
    const kelompokId = parseOptionalIntQuery(
      req.query.kelompokId ?? req.query.kelompok_id,
      "kelompokId"
    );
    const angkatan = parseOptionalIntQuery(req.query.angkatan, "angkatan");
    const status = parseOptionalWargaStatus(req.query.status ?? req.query.status_buka);
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const data = await getMonitoringWarga({
      mingguId,
      kelompokId,
      angkatan,
      status,
      search,
    });
    return sendSuccess(res, data, "OK");
  })
);

// GET /api/v1/admin/reporting/maba?mingguId=&memenuhiMinggu=&memenuhiThreshold=&search=
adminReportingRouter.get(
  "/reporting/maba",
  asyncHandler(async (req, res) => {
    const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");
    const memenuhiMinggu = parseOptionalBoolQuery(
      req.query.memenuhiMinggu ?? req.query.status_mingguan,
      "memenuhiMinggu"
    );
    const memenuhiThreshold = parseOptionalBoolQuery(
      req.query.memenuhiThreshold ??
        req.query.memenuhiKomposisi ??
        req.query.status_threshold,
      "memenuhiThreshold"
    );
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const data = await getReportingMaba({
      mingguId,
      memenuhiMinggu,
      memenuhiThreshold,
      search,
    });
    return sendSuccess(res, data, "OK");
  })
);

// GET /api/v1/admin/reporting/maba/:id
adminReportingRouter.get(
  "/reporting/maba/:id",
  asyncHandler(async (req, res) => {
    const mabaId = parseIntParam(req.params.id, "id");
    const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");

    const data = await getReportingMabaDetail(mabaId, mingguId);
    return sendSuccess(res, data, "OK");
  })
);
