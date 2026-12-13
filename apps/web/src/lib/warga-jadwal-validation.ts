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

function parseIsoParts(
  isoDate: string,
): { year: number; month: number; day: number } | null {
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

export function formatRentangMinggu(
  tanggalMulai: string,
  tanggalSelesai: string,
): string {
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

export function getDefaultDateForMinggu(
  minggu: MingguMitItem | undefined,
): string {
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
