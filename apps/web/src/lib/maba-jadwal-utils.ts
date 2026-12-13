const ID_SLOT_DATE = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatSlotDateLabel(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const date = new Date(year!, month! - 1, day!);
  if (Number.isNaN(date.getTime())) return isoDate;
  return ID_SLOT_DATE.format(date);
}

export function formatSlotTimeRange(jamMulai: string, jamSelesai: string): string {
  const start = jamMulai.slice(0, 5).replace(":", ".");
  const end = jamSelesai.slice(0, 5).replace(":", ".");
  return `${start}–${end} WIB`;
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
