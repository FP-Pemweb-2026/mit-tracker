import {
  formatTanggalLengkap,
  isValidHttpsUrl,
  padTwoDigits,
} from "@/lib/warga-jadwal-validation";
import type {
  WargaPermintaanItem,
  WargaPermintaanMaba,
} from "@/types/warga-permintaan";

export interface ApproveFormValues {
  tanggalFinal: string;
  jamFinal: string;
  lokasiFinal: string;
  gmapsUrlFinal: string;
  catatanWarga: string;
}

export type ApproveFormErrors = Partial<Record<keyof ApproveFormValues, string>>;

export interface PermintaanGroupInfo {
  kodeGrup: string;
  jadwalId: number;
  members: WargaPermintaanItem[];
  representative: WargaPermintaanMaba | null;
  isExplicitRepresentative: boolean;
  quotaNeeded: number;
  exceedsRemainingQuota: boolean;
}

export type PermintaanDisplayEntry =
  | {
      type: "single";
      key: string;
      item: WargaPermintaanItem;
      groupInfo?: PermintaanGroupInfo;
    }
  | {
      type: "group";
      key: string;
      groupInfo: PermintaanGroupInfo;
    };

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
  const tanggalSlot = normalizeSlotDateIso(item.jadwal.tanggal);
  const jamSlot = item.jadwal.jamMulai.trim().slice(0, 5);

  return {
    tanggalFinal: tanggalSlot,
    jamFinal: jamSlot,
    lokasiFinal: item.jadwal.lokasiDefault?.trim() ?? "",
    gmapsUrlFinal: item.jadwal.gmapsUrlDefault?.trim() ?? "",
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

  if (!values.jamFinal.trim()) {
    errors.jamFinal = "Jam pertemuan final wajib diisi.";
  }

  if (!values.lokasiFinal.trim()) {
    errors.lokasiFinal = "Nama tempat / lokasi final wajib diisi.";
  } else if (values.lokasiFinal.trim().length > 255) {
    errors.lokasiFinal = "Lokasi maksimal 255 karakter.";
  }

  const trimmedGmaps = values.gmapsUrlFinal.trim();
  if (trimmedGmaps && !isValidHttpsUrl(trimmedGmaps)) {
    errors.gmapsUrlFinal =
      "Link Google Maps wajib diawali https:// dan berupa URL yang valid.";
  } else if (trimmedGmaps.length > 500) {
    errors.gmapsUrlFinal = "Link Google Maps maksimal 500 karakter.";
  }

  if (values.catatanWarga.trim().length > 1000) {
    errors.catatanWarga = "Catatan tambahan maksimal 1000 karakter.";
  }

  return errors;
}

export function validateRejectReason(alasan: string): string | undefined {
  const trimmed = alasan.trim();
  if (!trimmed) {
    return "Alasan penolakan wajib diisi.";
  }
  if (trimmed.length > 500) {
    return "Alasan penolakan maksimal 500 karakter.";
  }
  return undefined;
}

export function isSlotQuotaFull(
  item: WargaPermintaanItem,
  fullSlotIds: ReadonlySet<number>,
): boolean {
  if (fullSlotIds.has(item.jadwalId)) return true;
  if (item.jadwal.status === "FULL") return true;
  if (
    typeof item.jadwal.sisaKuota === "number" &&
    item.jadwal.sisaKuota <= 0
  ) {
    return true;
  }
  if (
    typeof item.jadwal.terisi === "number" &&
    item.jadwal.terisi >= item.jadwal.kuotaMaks
  ) {
    return true;
  }
  return false;
}

function resolveRemainingQuota(item: WargaPermintaanItem): number | null {
  if (typeof item.jadwal.sisaKuota === "number") {
    return Math.max(0, item.jadwal.sisaKuota);
  }
  if (typeof item.jadwal.terisi === "number") {
    return Math.max(0, item.jadwal.kuotaMaks - item.jadwal.terisi);
  }
  return null;
}

function buildGroupInfoForMembers(
  kodeGrup: string,
  members: WargaPermintaanItem[],
): PermintaanGroupInfo {
  const first = members[0]!;
  const explicitSubmitterId =
    members.find((m) => typeof m.diajukanOlehId === "number")?.diajukanOlehId ??
    null;
  const explicitSubmitterObj =
    members.find((m) => m.diajukanOleh)?.diajukanOleh ?? null;

  let representative: WargaPermintaanMaba | null = explicitSubmitterObj;
  let isExplicitRepresentative = Boolean(explicitSubmitterObj);

  if (!representative && explicitSubmitterId !== null) {
    const matchedMember = members.find((m) => m.mabaId === explicitSubmitterId);
    if (matchedMember) {
      representative = matchedMember.maba;
      isExplicitRepresentative = true;
    }
  }

  if (!representative) {
    // Fallback to earliest created request in the group
    const sortedByTime = [...members].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
        a.id - b.id,
    );
    representative = sortedByTime[0]?.maba ?? null;
  }

  const orderedMembers = [...members].sort((a, b) => {
    const aIsRep = representative ? a.mabaId === representative.id : false;
    const bIsRep = representative ? b.mabaId === representative.id : false;
    if (aIsRep !== bIsRep) return aIsRep ? -1 : 1;
    return a.maba.nama.localeCompare(b.maba.nama, "id");
  });

  const remaining = resolveRemainingQuota(first);
  const quotaNeeded = orderedMembers.length;
  const exceedsRemainingQuota =
    remaining !== null ? quotaNeeded > remaining : false;

  return {
    kodeGrup,
    jadwalId: first.jadwalId,
    members: orderedMembers,
    representative,
    isExplicitRepresentative,
    quotaNeeded,
    exceedsRemainingQuota,
  };
}

/**
 * Groups pending requests that share the same non-empty `kodeGrup` so Warga can
 * immediately see the representative (pengaju), all Maba joining together (name & NRP),
 * and the total quota that will be consumed.
 */
export function buildPermintaanDisplayEntries(
  items: WargaPermintaanItem[],
): PermintaanDisplayEntry[] {
  const byGroupKey = new Map<string, WargaPermintaanItem[]>();

  for (const item of items) {
    const code = item.kodeGrup?.trim();
    if (!code) continue;
    const groupKey = `${item.jadwalId}::${code}`;
    const existing = byGroupKey.get(groupKey);
    if (existing) {
      existing.push(item);
    } else {
      byGroupKey.set(groupKey, [item]);
    }
  }

  const emittedGroups = new Set<string>();
  const entries: PermintaanDisplayEntry[] = [];

  for (const item of items) {
    const code = item.kodeGrup?.trim();
    if (code) {
      const groupKey = `${item.jadwalId}::${code}`;
      const groupMembers = byGroupKey.get(groupKey) ?? [item];
      if (groupMembers.length > 1) {
        if (emittedGroups.has(groupKey)) continue;
        emittedGroups.add(groupKey);
        entries.push({
          type: "group",
          key: `group-${groupKey}`,
          groupInfo: buildGroupInfoForMembers(code, groupMembers),
        });
        continue;
      }

      // Single remaining request that still carries a kodeGrup / representative
      const singleGroupInfo = buildGroupInfoForMembers(code, groupMembers);
      entries.push({
        type: "single",
        key: `single-${item.id}`,
        item,
        groupInfo: singleGroupInfo,
      });
      continue;
    }

    entries.push({
      type: "single",
      key: `single-${item.id}`,
      item,
    });
  }

  return entries;
}
