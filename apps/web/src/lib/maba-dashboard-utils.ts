import type {
  CassetteWeekView,
  MabaDashboardData,
  MabaRiwayatTtdItem,
  MingguMitSummary,
} from "@/types/maba-dashboard";
import type { TodoItem } from "@/types/todo";

const SHORT_MONTHS_ID = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGS",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

const FULL_DATETIME_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function parseIsoDateParts(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatCassetteDateRange(startIso: string, endIso: string): string {
  const s = parseIsoDateParts(startIso);
  const e = parseIsoDateParts(endIso);
  if (!s || !e) return `${startIso} – ${endIso}`;

  const sMonth = SHORT_MONTHS_ID[s.month - 1] ?? "";
  const eMonth = SHORT_MONTHS_ID[e.month - 1] ?? "";

  if (s.year === e.year && s.month === e.month) {
    return `${s.day}–${e.day} ${eMonth} ${e.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${sMonth}–${e.day} ${eMonth} ${e.year}`;
  }
  return `${s.day} ${sMonth} ${s.year}–${e.day} ${eMonth} ${e.year}`;
}

export function formatCompletedTimestamp(item: MabaRiwayatTtdItem): string {
  const raw = item.completedAt ?? item.waktuPertemuanFinal;
  if (!raw) return "Terverifikasi";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "Terverifikasi";
  return `${FULL_DATETIME_ID.format(parsed)} WIB`;
}

export function computeSafePercent(tercapai: number, target: number): number {
  if (!Number.isFinite(tercapai) || !Number.isFinite(target)) return 0;
  if (target <= 0) {
    return tercapai > 0 ? 100 : 0;
  }
  return Math.max(0, Math.min(100, Math.round((tercapai / target) * 100)));
}

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

export function padThree(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(3, "0");
}

export function isValidSignaturePreviewUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:image/")) {
    return trimmed;
  }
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

export function buildCassetteWeeks(
  dashboard: MabaDashboardData | null,
  mingguList: MingguMitSummary[],
  riwayat: MabaRiwayatTtdItem[],
  upcomingTodos: TodoItem[],
): CassetteWeekView[] {
  const completedByWeek = new Map<number, Set<number>>();
  for (const row of riwayat) {
    let set = completedByWeek.get(row.mingguId);
    if (!set) {
      set = new Set<number>();
      completedByWeek.set(row.mingguId, set);
    }
    set.add(row.warga.id);
  }

  const pendingByWeek = new Map<number, Set<number>>();
  for (const todo of upcomingTodos) {
    const completedSet = completedByWeek.get(todo.mingguId);
    let set = pendingByWeek.get(todo.mingguId);
    if (!set) {
      set = new Set<number>();
      pendingByWeek.set(todo.mingguId, set);
    }
    for (const w of todo.pesertaWarga) {
      if (completedSet?.has(w.id)) continue;
      set.add(w.id);
    }
  }

  if (mingguList.length > 0) {
    return mingguList
      .slice()
      .sort((a, b) => a.nomorMinggu - b.nomorMinggu)
      .map((m) => {
        const isActive = dashboard?.mingguAktif?.id === m.id || m.isActive;
        const tercapai =
          dashboard?.mingguAktif?.id === m.id
            ? dashboard.mingguAktif.tercapai
            : completedByWeek.get(m.id)?.size ?? 0;
        const target =
          dashboard?.mingguAktif?.id === m.id
            ? dashboard.mingguAktif.target
            : m.targetMinWarga;
        return {
          id: m.id,
          nomorMinggu: m.nomorMinggu,
          tanggalMulai: m.tanggalMulai,
          tanggalSelesai: m.tanggalSelesai,
          tercapai,
          pending: pendingByWeek.get(m.id)?.size ?? 0,
          target,
          isActive,
        };
      });
  }

  if (dashboard?.mingguAktif) {
    const a = dashboard.mingguAktif;
    return [
      {
        id: a.id,
        nomorMinggu: a.nomorMinggu,
        tanggalMulai: a.tanggalMulai,
        tanggalSelesai: a.tanggalSelesai,
        tercapai: a.tercapai,
        pending: pendingByWeek.get(a.id)?.size ?? 0,
        target: a.target,
        isActive: true,
      },
    ];
  }

  return [];
}
