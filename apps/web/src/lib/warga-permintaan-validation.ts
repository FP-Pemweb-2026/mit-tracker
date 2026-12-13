import {
  formatTanggalLengkap,
  isValidHttpsUrl,
  padTwoDigits,
} from "@/lib/warga-jadwal-validation";
import type { WargaPermintaanItem } from "@/types/warga-permintaan";

export interface ApproveFormValues {
  tanggalFinal: string;
  jamFinal: string;
  lokasiFinal: string;
  gmapsUrlFinal: string;
  catatanWarga: string;
}

export type ApproveFormErrors = Partial<Record<keyof ApproveFormValues, string>>;

export function normalizeSlotDateIso(rawDate: string): string {
  return rawDate.trim().slice(0, 10);
}

export function formatSlotTanggal(rawDate: string): string {
  return formatTanggalLengkap(normalizeSlotDateIso(rawDate));
}

export function formatSubmittedAt(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  const datePart = formatTanggalLengkap(
    `${parsed.getFullYear()}-${padTwoDigits(parsed.getMonth() + 1)}-${padTwoDigits(
      parsed.getDate(),
    )}`,
  );
  const hh = padTwoDigits(parsed.getHours());
  const mm = padTwoDigits(parsed.getMinutes());
  return `${datePart}, ${hh}:${mm}`;
}

export function buildApproveInitialValues(
  item: WargaPermintaanItem,
): ApproveFormValues {
  const tanggalUsulan = normalizeSlotDateIso(item.tanggalUsulan);
  const jamUsulan = item.jamMulaiUsulan.trim().slice(0, 5);

  return {
    tanggalFinal: tanggalUsulan,
    jamFinal: jamUsulan,
    lokasiFinal:
      item.lokasiUsulan?.trim() ||
      item.ketersediaanInfo?.lokasiDefault?.trim() ||
      "",
    gmapsUrlFinal: item.ketersediaanInfo?.gmapsUrlDefault?.trim() ?? "",
    catatanWarga: item.catatanWarga?.trim() ?? "",
  };
}

export function combineDateAndTimeToIso(tanggal: string, jam: string): string {
  const [year, month, day] = tanggal.split("-").map(Number);
  const [hour, minute] = jam.split(":").map(Number);
  const localDate = new Date(
    year ?? 2026,
    (month ?? 1) - 1,
    day ?? 1,
    hour ?? 0,
    minute ?? 0,
    0,
    0,
  );
  return localDate.toISOString();
}

export function validateApproveForm(
  values: ApproveFormValues,
): ApproveFormErrors {
  const errors: ApproveFormErrors = {};

  if (!values.tanggalFinal.trim()) {
    errors.tanggalFinal = "Tanggal pertemuan final wajib diisi.";
  }

  if (!/^\d{2}:\d{2}$/.test(values.jamFinal.trim())) {
    errors.jamFinal = "Format jam wajib HH:MM (misal 14:00).";
  }

  if (!values.lokasiFinal.trim()) {
    errors.lokasiFinal = "Lokasi final pertemuan wajib diisi.";
  } else if (values.lokasiFinal.trim().length > 200) {
    errors.lokasiFinal = "Lokasi maksimal 200 karakter.";
  }

  if (values.gmapsUrlFinal.trim() && !isValidHttpsUrl(values.gmapsUrlFinal)) {
    errors.gmapsUrlFinal = "Link Google Maps harus diawali https://";
  }

  if (values.catatanWarga.trim().length > 500) {
    errors.catatanWarga = "Catatan warga maksimal 500 karakter.";
  }

  return errors;
}

export function validateRejectReason(alasan: string): string | undefined {
  const trimmed = alasan.trim();
  if (!trimmed) {
    return "Alasan penolakan wajib diisi agar Maba mendapat penjelasan yang jelas.";
  }
  if (trimmed.length > 500) {
    return "Alasan penolakan maksimal 500 karakter.";
  }
  return undefined;
}
