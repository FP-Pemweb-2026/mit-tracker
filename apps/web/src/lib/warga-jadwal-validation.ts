import type { MingguMitItem } from "@/types/warga-jadwal";

const BULAN_PENDEK = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const HARI_NAMA = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

export interface SlotFormValues {
  mingguId: number;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  kuotaMaks: string;
  lokasiDefault: string;
  gmapsUrlDefault: string;
  catatanSlot: string;
}

export type SlotFormErrors = Partial<Record<keyof SlotFormValues, string>>;

function parseIsoParts(isoDate: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function formatTanggalLengkap(isoDate: string): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  const date = new Date(parts.year, parts.month - 1, parts.day);
  const hari = HARI_NAMA[date.getDay()] ?? "";
  const bulan = BULAN_PENDEK[parts.month - 1] ?? "";
  return `${hari}, ${parts.day} ${bulan} ${parts.year}`;
}

export function formatRentangMinggu(tanggalMulai: string, tanggalSelesai: string): string {
  const start = parseIsoParts(tanggalMulai);
  const end = parseIsoParts(tanggalSelesai);
  if (!start || !end) return `${tanggalMulai} – ${tanggalSelesai}`;

  const startBulan = BULAN_PENDEK[start.month - 1] ?? "";
  const endBulan = BULAN_PENDEK[end.month - 1] ?? "";

  if (start.year === end.year && start.month === end.month) {
    return `${start.day}–${end.day} ${endBulan} ${end.year}`;
  }
  if (start.year === end.year) {
    return `${start.day} ${startBulan} – ${end.day} ${endBulan} ${end.year}`;
  }
  return `${start.day} ${startBulan} ${start.year} – ${end.day} ${endBulan} ${end.year}`;
}

export function padTwoDigits(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (!trimmed.startsWith("https://")) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function getDefaultDateForMinggu(minggu: MingguMitItem | undefined): string {
  if (!minggu) return "";
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${padTwoDigits(now.getMonth() + 1)}-${padTwoDigits(
    now.getDate(),
  )}`;
  if (todayIso >= minggu.tanggalMulai && todayIso <= minggu.tanggalSelesai) {
    return todayIso;
  }
  return minggu.tanggalMulai;
}

export function validateSlotForm(
  values: SlotFormValues,
  options: {
    minggu?: MingguMitItem;
    mode: "create" | "edit";
    minKuotaTerisi: number;
  },
): SlotFormErrors {
  const errors: SlotFormErrors = {};

  if (!values.mingguId || values.mingguId <= 0) {
    errors.mingguId = "Pilih minggu MIT terlebih dahulu.";
  }

  if (!values.tanggal.trim()) {
    errors.tanggal = "Tanggal wajib diisi.";
  } else if (options.minggu) {
    if (
      values.tanggal < options.minggu.tanggalMulai ||
      values.tanggal > options.minggu.tanggalSelesai
    ) {
      errors.tanggal = `Tanggal harus dalam rentang Minggu ${options.minggu.nomorMinggu} (${formatRentangMinggu(
        options.minggu.tanggalMulai,
        options.minggu.tanggalSelesai,
      )}).`;
    }
  }

  if (!values.jamMulai.trim()) {
    errors.jamMulai = "Jam mulai wajib diisi.";
  }
  if (!values.jamSelesai.trim()) {
    errors.jamSelesai = "Jam selesai wajib diisi.";
  }

  if (values.jamMulai && values.jamSelesai && values.jamSelesai <= values.jamMulai) {
    errors.jamSelesai = "Jam selesai harus lebih akhir dari jam mulai.";
  }

  if (
    options.mode === "create" &&
    !errors.tanggal &&
    !errors.jamMulai &&
    values.tanggal &&
    values.jamMulai
  ) {
    const parts = parseIsoParts(values.tanggal);
    const [hourStr, minuteStr] = values.jamMulai.split(":");
    if (parts && hourStr !== undefined && minuteStr !== undefined) {
      const slotStart = new Date(
        parts.year,
        parts.month - 1,
        parts.day,
        Number(hourStr),
        Number(minuteStr),
        0,
        0,
      );
      if (slotStart.getTime() <= Date.now()) {
        errors.tanggal = "Tanggal dan jam mulai slot tidak boleh di waktu yang sudah lewat.";
      }
    }
  }

  const parsedKuota = Number(values.kuotaMaks);
  if (!values.kuotaMaks.trim() || !Number.isInteger(parsedKuota) || parsedKuota < 1) {
    errors.kuotaMaks = "Kuota maksimal minimal 1 peserta.";
  } else if (options.mode === "edit" && parsedKuota < options.minKuotaTerisi) {
    errors.kuotaMaks = `Kuota tidak boleh lebih kecil dari peserta yang sudah ACC (${options.minKuotaTerisi}).`;
  }

  if (values.gmapsUrlDefault.trim() && !isValidHttpsUrl(values.gmapsUrlDefault)) {
    errors.gmapsUrlDefault = "Link Google Maps wajib diawali https:// dan berupa URL yang valid.";
  }

  if (values.lokasiDefault.trim().length > 255) {
    errors.lokasiDefault = "Lokasi maksimal 255 karakter.";
  }

  if (values.catatanSlot.trim().length > 1000) {
    errors.catatanSlot = "Catatan slot maksimal 1000 karakter.";
  }

  return errors;
}
