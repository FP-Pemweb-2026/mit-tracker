import type { Request, Response } from "express";
import { parseIntParam, sendSuccess } from "../lib/http";
import {
  getMonitoringWarga,
  getReportingMaba,
  getReportingMabaDetail,
} from "../services/admin-reporting.service";
import {
  parseOptionalBoolQuery,
  parseOptionalIntQuery,
  parseOptionalWargaStatus,
} from "../validators/common.validator";

export async function getAdminMonitoringWarga(req: Request, res: Response) {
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
}

export async function getAdminReportingMaba(req: Request, res: Response) {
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
}

export async function getAdminReportingMabaDetail(req: Request, res: Response) {
  const mabaId = parseIntParam(req.params.id, "id");
  const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");

  const data = await getReportingMabaDetail(mabaId, mingguId);
  return sendSuccess(res, data, "OK");
}
