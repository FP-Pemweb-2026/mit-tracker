import { JadwalStatus, PermintaanStatus, type JadwalKetersediaan } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface CreateWargaJadwalInput {
  mingguId: number;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  kuotaMaks: number;
  lokasiDefault?: string | null;
  gmapsUrlDefault?: string | null;
  catatanSlot?: string | null;
}

export interface UpdateWargaJadwalInput {
  mingguId?: number;
  tanggal?: string;
  jamMulai?: string;
  jamSelesai?: string;
  kuotaMaks?: number;
  lokasiDefault?: string | null;
  gmapsUrlDefault?: string | null;
  catatanSlot?: string | null;
  status?: "OPEN" | "CLOSED";
}

function parseIsoDate(dateStr: string, fieldName: string): Date {
  if (!ISO_DATE_RE.test(dateStr)) {
    throw new AppError(422, `Format ${fieldName} harus YYYY-MM-DD`, [
      { field: fieldName, message: "Format tanggal harus YYYY-MM-DD" },
    ]);
  }
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateStr) {
    throw new AppError(422, `Tanggal ${fieldName} tidak valid`, [
      { field: fieldName, message: "Tanggal tidak valid" },
    ]);
  }
  return date;
}

function parseTimeToMinutes(timeStr: string, fieldName: string): number {
  const match = TIME_RE.exec(timeStr);
  if (!match) {
    throw new AppError(422, `Format ${fieldName} harus HH:MM`, [
      { field: fieldName, message: "Format jam harus HH:MM (00:00 sampai 23:59)" },
    ]);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

function assertValidHttpsUrl(urlStr: string | null | undefined, fieldName: string): string | null {
  if (urlStr === undefined || urlStr === null) return null;
  const trimmed = urlStr.trim();
  if (trimmed === "") return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(422, `URL ${fieldName} tidak valid`, [
      { field: fieldName, message: "URL harus valid dan diawali https://" },
    ]);
  }

  if (parsed.protocol !== "https:") {
    throw new AppError(422, `URL ${fieldName} harus menggunakan protokol https://`, [
      { field: fieldName, message: "URL wajib berawalan https://" },
    ]);
  }

  return trimmed;
}

function assertSlotNotInPast(dateStr: string, jamMulai: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = jamMulai.split(":").map(Number);
  const slotStart = new Date(year!, month! - 1, day!, hour!, minute!, 0, 0);
  if (slotStart.getTime() <= Date.now()) {
    throw new AppError(422, "Tanggal atau jam slot sudah lewat", [
      { field: "tanggal", message: "Jadwal ketersediaan tidak boleh di waktu yang sudah lewat" },
    ]);
  }
}

function serializeJadwal(slot: JadwalKetersediaan, terisi: number) {
  return {
    id: slot.id,
    mingguId: slot.mingguId,
    tanggal: formatIsoDate(slot.tanggal),
    jamMulai: slot.jamMulai,
    jamSelesai: slot.jamSelesai,
    kuotaMaks: slot.kuotaMaks,
    terisi,
    sisaKuota: Math.max(slot.kuotaMaks - terisi, 0),
    lokasiDefault: slot.lokasiDefault,
    gmapsUrlDefault: slot.gmapsUrlDefault,
    catatanSlot: slot.catatanSlot,
    status: slot.status,
  };
}

export async function listWargaJadwal(wargaId: number, mingguId?: number) {
  const slots = await prisma.jadwalKetersediaan.findMany({
    where: {
      wargaId,
      ...(mingguId !== undefined ? { mingguId } : {}),
    },
    orderBy: [{ tanggal: "asc" }, { jamMulai: "asc" }, { id: "asc" }],
  });

  if (slots.length === 0) return [];

  const slotIds = slots.map((s) => s.id);
  const filledCounts = await prisma.permintaanMit.groupBy({
    by: ["jadwalId"],
    where: {
      jadwalId: { in: slotIds },
      status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
    },
    _count: { _all: true },
  });

  const filledMap = new Map<number, number>();
  for (const row of filledCounts) {
    filledMap.set(row.jadwalId, row._count._all);
  }

  return slots.map((slot) => serializeJadwal(slot, filledMap.get(slot.id) ?? 0));
}

export async function createWargaJadwal(wargaId: number, input: CreateWargaJadwalInput) {
  const tanggalDate = parseIsoDate(input.tanggal, "tanggal");
  const startMinutes = parseTimeToMinutes(input.jamMulai, "jamMulai");
  const endMinutes = parseTimeToMinutes(input.jamSelesai, "jamSelesai");

  if (endMinutes <= startMinutes) {
    throw new AppError(422, "Jam selesai harus lebih akhir dari jam mulai", [
      { field: "jamSelesai", message: "jamSelesai harus lebih besar dari jamMulai" },
    ]);
  }

  const validGmaps = assertValidHttpsUrl(input.gmapsUrlDefault, "gmapsUrlDefault");

  const minggu = await prisma.mingguMit.findUnique({
    where: { id: input.mingguId },
  });

  if (!minggu) {
    throw new AppError(404, "Periode minggu tidak ditemukan");
  }

  if (tanggalDate < minggu.tanggalMulai || tanggalDate > minggu.tanggalSelesai) {
    throw new AppError(
      422,
      `Tanggal slot harus berada dalam rentang Minggu ${minggu.nomorMinggu} (${formatIsoDate(
        minggu.tanggalMulai
      )} s/d ${formatIsoDate(minggu.tanggalSelesai)})`,
      [{ field: "tanggal", message: "Tanggal di luar rentang minggu yang dipilih" }]
    );
  }

  assertSlotNotInPast(input.tanggal, input.jamMulai);

  const lokasiDefault =
    input.lokasiDefault !== undefined && input.lokasiDefault !== null
      ? input.lokasiDefault.trim() || null
      : null;
  const catatanSlot =
    input.catatanSlot !== undefined && input.catatanSlot !== null
      ? input.catatanSlot.trim() || null
      : null;

  const created = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId,
      mingguId: input.mingguId,
      tanggal: tanggalDate,
      jamMulai: input.jamMulai,
      jamSelesai: input.jamSelesai,
      kuotaMaks: input.kuotaMaks,
      lokasiDefault,
      gmapsUrlDefault: validGmaps,
      catatanSlot,
      status: JadwalStatus.OPEN,
    },
  });

  return serializeJadwal(created, 0);
}

export async function updateWargaJadwal(
  wargaId: number,
  jadwalId: number,
  input: UpdateWargaJadwalInput
) {
  const existing = await prisma.jadwalKetersediaan.findUnique({
    where: { id: jadwalId },
  });

  if (!existing) {
    throw new AppError(404, "Jadwal ketersediaan tidak ditemukan");
  }

  if (existing.wargaId !== wargaId) {
    throw new AppError(403, "Anda tidak memiliki izin untuk mengubah jadwal milik warga lain");
  }

  const nextMingguId = input.mingguId ?? existing.mingguId;
  const nextTanggalDate =
    input.tanggal !== undefined ? parseIsoDate(input.tanggal, "tanggal") : existing.tanggal;
  const nextJamMulai = input.jamMulai ?? existing.jamMulai;
  const nextJamSelesai = input.jamSelesai ?? existing.jamSelesai;

  const startMinutes = parseTimeToMinutes(nextJamMulai, "jamMulai");
  const endMinutes = parseTimeToMinutes(nextJamSelesai, "jamSelesai");
  if (endMinutes <= startMinutes) {
    throw new AppError(422, "Jam selesai harus lebih akhir dari jam mulai", [
      { field: "jamSelesai", message: "jamSelesai harus lebih besar dari jamMulai" },
    ]);
  }

  const minggu = await prisma.mingguMit.findUnique({
    where: { id: nextMingguId },
  });
  if (!minggu) {
    throw new AppError(404, "Periode minggu tidak ditemukan");
  }

  if (nextTanggalDate < minggu.tanggalMulai || nextTanggalDate > minggu.tanggalSelesai) {
    throw new AppError(
      422,
      `Tanggal slot harus berada dalam rentang Minggu ${minggu.nomorMinggu} (${formatIsoDate(
        minggu.tanggalMulai
      )} s/d ${formatIsoDate(minggu.tanggalSelesai)})`,
      [{ field: "tanggal", message: "Tanggal di luar rentang minggu yang dipilih" }]
    );
  }

  let nextGmapsUrl: string | null | undefined = undefined;
  if (input.gmapsUrlDefault !== undefined) {
    nextGmapsUrl = assertValidHttpsUrl(input.gmapsUrlDefault, "gmapsUrlDefault");
  }

  const terisi = await prisma.permintaanMit.count({
    where: {
      jadwalId,
      status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
    },
  });

  const nextKuotaMaks = input.kuotaMaks ?? existing.kuotaMaks;
  if (nextKuotaMaks < terisi) {
    throw new AppError(
      400,
      `Kuota maksimal tidak boleh lebih kecil dari jumlah maba yang sudah ACC (${terisi})`,
      [{ field: "kuotaMaks", message: `Kuota minimal harus ${terisi}` }]
    );
  }

  let nextStatus: JadwalStatus = existing.status;
  if (input.status === "CLOSED") {
    nextStatus = JadwalStatus.CLOSED;
  } else if (input.status === "OPEN") {
    nextStatus = nextKuotaMaks === terisi ? JadwalStatus.FULL : JadwalStatus.OPEN;
  } else if (existing.status === JadwalStatus.CLOSED) {
    nextStatus = JadwalStatus.CLOSED;
  } else if (nextKuotaMaks === terisi) {
    nextStatus = JadwalStatus.FULL;
  } else if (existing.status === JadwalStatus.FULL && nextKuotaMaks > terisi) {
    nextStatus = JadwalStatus.OPEN;
  }

  const updated = await prisma.jadwalKetersediaan.update({
    where: { id: jadwalId },
    data: {
      ...(input.mingguId !== undefined ? { mingguId: nextMingguId } : {}),
      ...(input.tanggal !== undefined ? { tanggal: nextTanggalDate } : {}),
      ...(input.jamMulai !== undefined ? { jamMulai: nextJamMulai } : {}),
      ...(input.jamSelesai !== undefined ? { jamSelesai: nextJamSelesai } : {}),
      ...(input.kuotaMaks !== undefined ? { kuotaMaks: nextKuotaMaks } : {}),
      ...(input.lokasiDefault !== undefined
        ? { lokasiDefault: input.lokasiDefault ? input.lokasiDefault.trim() || null : null }
        : {}),
      ...(nextGmapsUrl !== undefined ? { gmapsUrlDefault: nextGmapsUrl } : {}),
      ...(input.catatanSlot !== undefined
        ? { catatanSlot: input.catatanSlot ? input.catatanSlot.trim() || null : null }
        : {}),
      status: nextStatus,
    },
  });

  return serializeJadwal(updated, terisi);
}

export async function deleteWargaJadwal(wargaId: number, jadwalId: number) {
  const existing = await prisma.jadwalKetersediaan.findUnique({
    where: { id: jadwalId },
  });

  if (!existing) {
    throw new AppError(404, "Jadwal ketersediaan tidak ditemukan");
  }

  if (existing.wargaId !== wargaId) {
    throw new AppError(403, "Anda tidak memiliki izin untuk menghapus jadwal milik warga lain");
  }

  const activeCount = await prisma.permintaanMit.count({
    where: {
      jadwalId,
      status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
    },
  });

  if (activeCount > 0) {
    throw new AppError(
      409,
      "Jadwal tidak dapat dihapus karena sudah memiliki permintaan berstatus APPROVED atau COMPLETED"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.permintaanMit.deleteMany({
      where: {
        jadwalId,
        status: { notIn: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
      },
    });
    await tx.jadwalKetersediaan.delete({
      where: { id: jadwalId },
    });
  });

  return { id: jadwalId };
}
