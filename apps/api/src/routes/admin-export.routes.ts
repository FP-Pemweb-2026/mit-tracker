import { Role } from "@prisma/client";
import { Router } from "express";
import { buildCsv, buildXlsxBuffer } from "../lib/csv";
import { AppError, asyncHandler, parseIntParam } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  getMonitoringWarga,
  getReportingMaba,
  type WargaStatusMinggu,
} from "../services/admin-reporting.service";

export const adminExportRouter = Router();

adminExportRouter.use(requireAuth, requireRole(Role.ADMIN));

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

function parseFormat(raw: unknown): "csv" | "xlsx" {
  const fmt = String(raw ?? "csv").trim().toLowerCase();
  if (fmt === "" || fmt === "csv") return "csv";
  if (fmt === "xlsx" || fmt === "excel") return "xlsx";
  throw new AppError(422, "Format export harus 'csv' atau 'xlsx'", [
    { field: "format", message: "Gunakan format=csv atau format=xlsx" },
  ]);
}

function parseOptionalWargaStatus(raw: unknown): WargaStatusMinggu | undefined {
  if (raw === undefined || raw === null) return undefined;
  const str = String(raw).trim().toUpperCase();
  if (str === "") return undefined;
  if (str === "OPEN" || str === "NOT_AVAILABLE" || str === "NOT_OPENED") return str;
  throw new AppError(
    422,
    "Parameter status harus OPEN, NOT_AVAILABLE, atau NOT_OPENED",
    [{ field: "status", message: "Harus OPEN, NOT_AVAILABLE, atau NOT_OPENED" }]
  );
}

function mapStatusWargaLabel(status: WargaStatusMinggu): string {
  switch (status) {
    case "OPEN":
      return "Avail";
    case "NOT_AVAILABLE":
      return "Tidak Avail";
    case "NOT_OPENED":
      return "Belum Set";
  }
}

// GET /api/v1/admin/export/maba?mingguId=1&format=csv
adminExportRouter.get(
  "/maba",
  asyncHandler(async (req, res) => {
    const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");
    const memenuhiMinggu = parseOptionalBoolQuery(
      req.query.memenuhiMinggu ?? req.query.status_mingguan,
      "memenuhiMinggu"
    );
    const memenuhiThreshold = parseOptionalBoolQuery(
      req.query.memenuhiThreshold ?? req.query.memenuhiKomposisi,
      "memenuhiThreshold"
    );
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const format = parseFormat(req.query.format);

    const report = await getReportingMaba({
      mingguId,
      memenuhiMinggu,
      memenuhiThreshold,
      search,
    });

    const angkatanHeaders = report.thresholds.map(
      (t) => `Angkatan ${t.angkatan} (Target ${t.targetMinWarga})`
    );

    const headers = [
      "NIM/NRP",
      "Nama Maba",
      "Email",
      "No Kontak",
      "Total TTD Sah",
      "Target Total Threshold",
      "Capaian Minggu",
      "Target Minggu",
      "Status Target Mingguan",
      "Status Threshold Angkatan",
      ...angkatanHeaders,
    ];

    const rows = report.items.map((item) => [
      item.nimNrp,
      item.nama,
      item.email,
      item.noKontak ?? "-",
      item.totalTtdSah,
      item.totalTargetThreshold,
      item.mingguTercapai,
      item.mingguTarget,
      item.memenuhiMinggu ? "Memenuhi" : "Belum Memenuhi",
      item.memenuhiThreshold ? "Lengkap" : "Belum Lengkap",
      ...item.thresholdProgress.map((tp) => `${tp.tercapai}/${tp.target}`),
    ]);

    const suffix = report.minggu ? `-minggu-${report.minggu.nomorMinggu}` : "";

    if (format === "xlsx") {
      const buffer = await buildXlsxBuffer("Reporting Maba", headers, rows);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="reporting-maba${suffix}.xlsx"`
      );
      return res.status(200).send(buffer);
    }

    const csv = buildCsv(headers, rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="reporting-maba${suffix}.csv"`
    );
    return res.status(200).send(csv);
  })
);

// GET /api/v1/admin/export/warga?mingguId=1&kelompokId=&angkatan=&format=csv
adminExportRouter.get(
  "/warga",
  asyncHandler(async (req, res) => {
    const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");
    const kelompokId = parseOptionalIntQuery(
      req.query.kelompokId ?? req.query.kelompok_id,
      "kelompokId"
    );
    const angkatan = parseOptionalIntQuery(req.query.angkatan, "angkatan");
    const status = parseOptionalWargaStatus(req.query.status ?? req.query.status_buka);
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const format = parseFormat(req.query.format);

    const monitoring = await getMonitoringWarga({
      mingguId,
      kelompokId,
      angkatan,
      status,
      search,
    });

    const headers = [
      "NIM/NRP",
      "Nama Warga",
      "Angkatan",
      "Kelompok Warga",
      "No Kontak",
      "Status Minggu",
      "Request Masuk",
      "Total ACC",
      "Total Selesai (TTD Sah)",
      "Melebihi Batas Mingguan",
    ];

    const rows = monitoring.items.map((item) => [
      item.nimNrp,
      item.nama,
      item.angkatan ?? "-",
      item.kelompok?.namaKelompok ?? "Belum Diatur",
      item.noKontak ?? "-",
      mapStatusWargaLabel(item.statusMinggu),
      item.requestMasuk,
      item.totalAcc,
      item.totalSelesai,
      item.exceedsWeeklyWarning ? "Ya (Warning)" : "Tidak",
    ]);

    const suffix = monitoring.minggu ? `-minggu-${monitoring.minggu.nomorMinggu}` : "";

    if (format === "xlsx") {
      const buffer = await buildXlsxBuffer("Monitoring Warga", headers, rows);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="monitoring-warga${suffix}.xlsx"`
      );
      return res.status(200).send(buffer);
    }

    const csv = buildCsv(headers, rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="monitoring-warga${suffix}.csv"`
    );
    return res.status(200).send(csv);
  })
);
