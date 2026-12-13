import type {
  AngkatanThresholdItem,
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
    if (completedSet?.has(todo.warga.id)) continue;
    let set = pendingByWeek.get(todo.mingguId);
    if (!set) {
      set = new Set<number>();
      pendingByWeek.set(todo.mingguId, set);
    }
    set.add(todo.warga.id);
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

/**
 * Extracts ITS angkatan (IT22 / IT23 / IT24) from NRP digits 5-6 (e.g. 5025221001 -> IT22).
 * Deduplicates by warga.id so each unique Warga counts once.
 */
export function computeAngkatanThresholds(
  riwayat: MabaRiwayatTtdItem[],
): AngkatanThresholdItem[] {
  const seenWargaByAngkatan: Record<"IT22" | "IT23" | "IT24", Set<number>> = {
    IT22: new Set<number>(),
    IT23: new Set<number>(),
    IT24: new Set<number>(),
  };

  for (const row of riwayat) {
    const nrp = row.warga.nimNrp.trim();
    const yearCode = nrp.length >= 6 ? nrp.slice(4, 6) : "";
    if (yearCode === "22") seenWargaByAngkatan.IT22.add(row.warga.id);
    else if (yearCode === "23") seenWargaByAngkatan.IT23.add(row.warga.id);
    else if (yearCode === "24") seenWargaByAngkatan.IT24.add(row.warga.id);
  }

  const targets: Array<{ code: "IT22" | "IT23" | "IT24"; target: number }> = [
    { code: "IT22", target: 4 },
    { code: "IT23", target: 24 },
    { code: "IT24", target: 72 },
  ];

  return targets.map(({ code, target }) => {
    const tercapai = seenWargaByAngkatan[code].size;
    return {
      code,
      tercapai,
      target,
      memenuhi: tercapai >= target,
    };
  });
}
