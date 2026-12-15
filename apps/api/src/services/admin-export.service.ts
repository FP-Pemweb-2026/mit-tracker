import { buildCsv, buildXlsxBuffer } from "../lib/csv";
import {
  getMonitoringWarga,
  getReportingMaba,
  type MonitoringWargaFilter,
  type ReportingMabaFilter,
  type WargaStatusMinggu,
} from "./admin-reporting.service";

export type ExportFormat = "csv" | "xlsx";

export interface ExportFilePayload {
  contentType: string;
  filename: string;
  body: string | Buffer;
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

export async function buildMabaExportFile(
  filters: ReportingMabaFilter,
  format: ExportFormat
): Promise<ExportFilePayload> {
  const report = await getReportingMaba(filters);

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
    return {
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: `reporting-maba${suffix}.xlsx`,
      body: buffer,
    };
  }

  return {
    contentType: "text/csv; charset=utf-8",
    filename: `reporting-maba${suffix}.csv`,
    body: buildCsv(headers, rows),
  };
}

export async function buildWargaExportFile(
  filters: MonitoringWargaFilter,
  format: ExportFormat
): Promise<ExportFilePayload> {
  const monitoring = await getMonitoringWarga(filters);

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
    return {
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: `monitoring-warga${suffix}.xlsx`,
      body: buffer,
    };
  }

  return {
    contentType: "text/csv; charset=utf-8",
    filename: `monitoring-warga${suffix}.csv`,
    body: buildCsv(headers, rows),
  };
}
