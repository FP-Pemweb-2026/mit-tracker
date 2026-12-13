import type { AdminMingguItem } from "@/types/admin-minggu";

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

export interface MingguFormValues {
  nomorMinggu: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: string;
  isActive: boolean;
}

export type MingguFormErrors = Partial<
  Record<"nomorMinggu" | "tanggalMulai" | "tanggalSelesai" | "targetMinWarga", string>
>;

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

export function padTwoDigits(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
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

export function getSuggestedNextWeekNumber(items: AdminMingguItem[]): number {
  if (items.length === 0) return 1;
  const maxNomor = items.reduce(
    (max, item) => (item.nomorMinggu > max ? item.nomorMinggu : max),
    0,
  );
  return maxNomor + 1;
}

export function getSuggestedNextDateRange(
  items: AdminMingguItem[],
): { tanggalMulai: string; tanggalSelesai: string } {
  const toIso = (date: Date) =>
    `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(
      date.getDate(),
    )}`;

  if (items.length > 0) {
    const latestEnd = [...items]
      .sort((a, b) => b.tanggalSelesai.localeCompare(a.tanggalSelesai))[0]
      ?.tanggalSelesai;
    const parts = latestEnd ? parseIsoParts(latestEnd) : null;
    if (parts) {
      const nextStart = new Date(parts.year, parts.month - 1, parts.day + 1);
      const nextEnd = new Date(parts.year, parts.month - 1, parts.day + 7);
      return {
        tanggalMulai: toIso(nextStart),
        tanggalSelesai: toIso(nextEnd),
      };
    }
  }

  const today = new Date();
  const nextEnd = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 6,
  );
  return {
    tanggalMulai: toIso(today),
    tanggalSelesai: toIso(nextEnd),
  };
}

export function validateMingguForm(values: MingguFormValues): MingguFormErrors {
  const errors: MingguFormErrors = {};

  const nomor = Number(values.nomorMinggu);
  if (
    !values.nomorMinggu.trim() ||
    !Number.isInteger(nomor) ||
    nomor < 1
  ) {
    errors.nomorMinggu = "Nomor minggu wajib berupa bilangan bulat minimal 1.";
  }

  const mulai = values.tanggalMulai.trim();
  const selesai = values.tanggalSelesai.trim();

  if (!mulai) {
    errors.tanggalMulai = "Tanggal mulai wajib diisi.";
  }
  if (!selesai) {
    errors.tanggalSelesai = "Tanggal selesai wajib diisi.";
  }

  if (mulai && selesai && selesai < mulai) {
    errors.tanggalSelesai =
      "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.";
  }

  const target = Number(values.targetMinWarga);
  if (
    !values.targetMinWarga.trim() ||
    !Number.isInteger(target) ||
    target < 1
  ) {
    errors.targetMinWarga =
      "Target minimal warga wajib berupa bilangan bulat minimal 1.";
  }

  return errors;
}
