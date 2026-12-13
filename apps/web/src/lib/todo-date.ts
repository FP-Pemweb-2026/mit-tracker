import type { TodoItem } from "@/types/todo";

export type ReminderBadgeTone = "overdue" | "nearest" | "upcoming";

export interface ReminderBadgeInfo {
  label: string;
  tone: ReminderBadgeTone;
  isOverdue: boolean;
}

const ID_DAY_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const ID_TIME_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function parseFallbackLocalDate(tanggal: string, jamMulai?: string): Date | null {
  const dateParts = tanggal.split("-").map(Number);
  if (dateParts.length !== 3 || dateParts.some(Number.isNaN)) {
    return null;
  }

  const [year, month, day] = dateParts;
  let hours = 0;
  let minutes = 0;

  if (jamMulai) {
    const timeParts = jamMulai.split(":").map(Number);
    if (timeParts.length >= 2 && !Number.isNaN(timeParts[0]) && !Number.isNaN(timeParts[1])) {
      hours = timeParts[0];
      minutes = timeParts[1];
    }
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

export function resolveMeetingDate(item: TodoItem): Date | null {
  if (item.waktuPertemuanFinal) {
    const parsed = new Date(item.waktuPertemuanFinal);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return parseFallbackLocalDate(item.jadwal.tanggal, item.jadwal.jamMulai);
}

function getLocalDayStartMs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function formatShortCountdown(diffMs: number): string {
  const totalMinutes = Math.max(1, Math.floor(diffMs / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 1) {
    return `${days}h ${String(hours).padStart(2, "0")}j`;
  }
  if (hours >= 1) {
    return `${String(hours).padStart(2, "0")}j ${String(minutes).padStart(2, "0")}m`;
  }
  return `${minutes}m lagi`;
}

export function getReminderBadge(
  item: TodoItem,
  now: Date = new Date(),
  isFirstUpcoming = false,
): ReminderBadgeInfo {
  const target = resolveMeetingDate(item);
  if (!target) {
    return {
      label: "Terjadwal",
      tone: isFirstUpcoming ? "nearest" : "upcoming",
      isOverdue: false,
    };
  }

  const diffMs = target.getTime() - now.getTime();
  const isOverdue = item.isOverdue || diffMs < 0;

  if (isOverdue) {
    return {
      label: "Menunggu Konfirmasi Warga",
      tone: "overdue",
      isOverdue: true,
    };
  }

  const dayDiff = Math.round(
    (getLocalDayStartMs(target) - getLocalDayStartMs(now)) / (24 * 60 * 60 * 1000),
  );

  if (dayDiff <= 0) {
    return {
      label: `Hari Ini · ${formatShortCountdown(diffMs)}`,
      tone: "nearest",
      isOverdue: false,
    };
  }

  if (dayDiff === 1) {
    return {
      label: `Besok · ${formatShortCountdown(diffMs)}`,
      tone: isFirstUpcoming ? "nearest" : "upcoming",
      isOverdue: false,
    };
  }

  return {
    label: `H-${dayDiff} · ${formatShortCountdown(diffMs)}`,
    tone: isFirstUpcoming ? "nearest" : "upcoming",
    isOverdue: false,
  };
}

export function formatMeetingDateLabel(item: TodoItem): string {
  const date = resolveMeetingDate(item);
  if (!date) return item.jadwal.tanggal;
  return ID_DAY_DATE_FORMATTER.format(date);
}

export function formatMeetingTimeRange(item: TodoItem): string {
  const date = resolveMeetingDate(item);
  const startClock = date
    ? ID_TIME_FORMATTER.format(date).replace(":", ".")
    : item.jadwal.jamMulai.replace(":", ".");

  const endClock = item.jadwal.jamSelesai
    ? item.jadwal.jamSelesai.slice(0, 5).replace(":", ".")
    : null;

  if (endClock && endClock !== startClock) {
    return `${startClock}–${endClock} WIB`;
  }
  return `${startClock} WIB`;
}

export function getSafeMapsUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sortTodoItems(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    const timeA = resolveMeetingDate(a)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const timeB = resolveMeetingDate(b)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (timeA !== timeB) return timeA - timeB;
    return a.id - b.id;
  });
}
