import {
  JadwalStatus,
  NotifikasiTipe,
  PermintaanStatus,
  Role,
  type Prisma,
} from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";
import { createNotificationSafe } from "./notifications.service";

export interface ListWargaPermintaanFilters {
  status?: PermintaanStatus;
  mingguId?: number;
}

export interface ApproveWargaPermintaanInput {
  waktuPertemuanFinal: string;
  lokasiFinal: string;
  gmapsUrlFinal?: string | null;
  catatanWarga?: string | null;
}

export interface RejectWargaPermintaanInput {
  alasan: string;
}

export interface CompleteWargaPermintaanInput {
  ttdDigitalUrl?: string | null;
}

export interface CancelWargaPermintaanInput {
  alasan: string;
}

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";
const MAX_SIGNATURE_BYTES = 500 * 1024;
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

function assertValidSignatureDataUrl(raw: string | null | undefined): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;

  if (!trimmed.startsWith(PNG_DATA_URL_PREFIX)) {
    throw new AppError(422, "Format ttdDigitalUrl tidak valid", [
      {
        field: "ttdDigitalUrl",
        message: "ttdDigitalUrl wajib diawali dengan data:image/png;base64,",
      },
    ]);
  }

  const base64Body = trimmed.slice(PNG_DATA_URL_PREFIX.length);
  if (base64Body.length === 0 || base64Body.length % 4 !== 0 || !BASE64_RE.test(base64Body)) {
    throw new AppError(422, "Payload base64 ttdDigitalUrl tidak valid", [
      { field: "ttdDigitalUrl", message: "Isi base64 tanda tangan tidak valid" },
    ]);
  }

  const decodedBytes = Buffer.byteLength(base64Body, "base64");
  if (decodedBytes > MAX_SIGNATURE_BYTES) {
    throw new AppError(422, "Ukuran ttdDigitalUrl melebihi batas maksimal 500KB", [
      {
        field: "ttdDigitalUrl",
        message: "Ukuran tanda tangan digital maksimal 500KB",
      },
    ]);
  }

  return trimmed;
}

function getSlotStartDateTime(tanggal: Date, jamMulai: string): Date {
  const isoDate = formatIsoDate(tanggal);
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = jamMulai.split(":").map(Number);
  return new Date(year!, month! - 1, day!, hour!, minute!, 0, 0);
}

export const wargaPermintaanInclude = {
  warga: {
    select: {
      id: true,
      nama: true,
    },
  },
  maba: {
    select: {
      id: true,
      nama: true,
      nimNrp: true,
      noKontak: true,
    },
  },
  jadwal: {
    select: {
      id: true,
      tanggal: true,
      jamMulai: true,
      jamSelesai: true,
      kuotaMaks: true,
      lokasiDefault: true,
      gmapsUrlDefault: true,
      catatanSlot: true,
      status: true,
    },
  },
  minggu: {
    select: {
      id: true,
      nomorMinggu: true,
    },
  },
} satisfies Prisma.PermintaanMitInclude;

type WargaPermintaanWithRelations = Prisma.PermintaanMitGetPayload<{
  include: typeof wargaPermintaanInclude;
}>;

export function serializeWargaPermintaan(item: WargaPermintaanWithRelations) {
  return {
    id: item.id,
    jadwalId: item.jadwalId,
    mabaId: item.mabaId,
    wargaId: item.wargaId,
    mingguId: item.mingguId,
    status: item.status,
    catatanMaba: item.catatanMaba,
    alasanTolakAtauBatal: item.alasanTolakAtauBatal,
    waktuPertemuanFinal: item.waktuPertemuanFinal,
    lokasiFinal: item.lokasiFinal,
    gmapsUrlFinal: item.gmapsUrlFinal,
    catatanWarga: item.catatanWarga,
    ttdDigitalUrl: item.ttdDigitalUrl,
    approvedAt: item.approvedAt,
    completedAt: item.completedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    maba: item.maba,
    jadwal: {
      ...item.jadwal,
      tanggal: formatIsoDate(item.jadwal.tanggal),
    },
    minggu: item.minggu,
  };
}

function parseIsoDateTime(value: string, fieldName: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(422, `Format ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus berupa tanggal/waktu ISO yang valid` },
    ]);
  }
  return parsed;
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

export function extractUtcDateOnly(date: Date): Date {
  return new Date(`${date.toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export async function listWargaPermintaan(
  wargaId: number,
  filters: ListWargaPermintaanFilters
) {
  const rows = await prisma.permintaanMit.findMany({
    where: {
      wargaId,
      ...(filters.status !== undefined ? { status: filters.status } : {}),
      ...(filters.mingguId !== undefined ? { mingguId: filters.mingguId } : {}),
    },
    include: wargaPermintaanInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  return rows.map(serializeWargaPermintaan);
}

export async function approveWargaPermintaan(
  wargaId: number,
  permintaanId: number,
  input: ApproveWargaPermintaanInput
) {
  const waktuFinal = parseIsoDateTime(input.waktuPertemuanFinal, "waktuPertemuanFinal");
  const lokasiFinal = input.lokasiFinal.trim();
  if (!lokasiFinal) {
    throw new AppError(422, "Lokasi pertemuan final wajib diisi", [
      { field: "lokasiFinal", message: "lokasiFinal tidak boleh kosong" },
    ]);
  }
  const gmapsUrlFinal = assertValidHttpsUrl(input.gmapsUrlFinal, "gmapsUrlFinal");
  const catatanWarga =
    input.catatanWarga !== undefined && input.catatanWarga !== null
      ? input.catatanWarga.trim() || null
      : null;

  const existing = await prisma.permintaanMit.findUnique({
    where: { id: permintaanId },
    select: { id: true, wargaId: true, jadwalId: true },
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  if (existing.wargaId !== wargaId) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk memproses permintaan milik warga lain"
    );
  }

  const finalDateOnly = extractUtcDateOnly(waktuFinal);

  const updated = await prisma.$transaction(
    async (tx) => {
      // Serialize concurrent ACC / cancel mutations on the same jadwal slot
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(-1::int, ${existing.jadwalId}::int)`;

      const [current, filledCount, matchedMinggu] = await Promise.all([
        tx.permintaanMit.findUnique({
          where: { id: permintaanId },
          include: { jadwal: true },
        }),
        tx.permintaanMit.count({
          where: {
            jadwalId: existing.jadwalId,
            status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
          },
        }),
        tx.mingguMit.findFirst({
          where: {
            tanggalMulai: { lte: finalDateOnly },
            tanggalSelesai: { gte: finalDateOnly },
          },
          select: { id: true },
        }),
      ]);

      if (!current) {
        throw new AppError(404, "Permintaan MIT tidak ditemukan");
      }

      if (current.status !== PermintaanStatus.PENDING) {
        throw new AppError(409, "Permintaan sudah dibatalkan atau telah diproses");
      }

      if (filledCount >= current.jadwal.kuotaMaks) {
        throw new AppError(409, "Kuota slot sudah penuh");
      }

      const resolvedMingguId = matchedMinggu?.id ?? current.mingguId;

      const approved = await tx.permintaanMit.update({
        where: { id: permintaanId },
        data: {
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: waktuFinal,
          lokasiFinal,
          gmapsUrlFinal,
          catatanWarga,
          approvedAt: new Date(),
          mingguId: resolvedMingguId,
        },
        include: wargaPermintaanInclude,
      });

      if (
        filledCount + 1 >= current.jadwal.kuotaMaks &&
        current.jadwal.status === JadwalStatus.OPEN
      ) {
        await tx.jadwalKetersediaan.update({
          where: { id: current.jadwalId },
          data: { status: JadwalStatus.FULL },
        });
        approved.jadwal.status = JadwalStatus.FULL;
      }

      return approved;
    },
    { maxWait: 10000, timeout: 15000 }
  );

  await createNotificationSafe({
    userId: updated.mabaId,
    judul: "Permintaan MIT Disetujui",
    pesan: `${updated.warga.nama} menyetujui jadwal MIT di ${lokasiFinal}.`,
    tipe: NotifikasiTipe.APPROVED,
    refPermintaanId: updated.id,
  });

  return serializeWargaPermintaan(updated);
}

export async function rejectWargaPermintaan(
  wargaId: number,
  permintaanId: number,
  input: RejectWargaPermintaanInput
) {
  const alasan = input.alasan.trim();
  if (!alasan) {
    throw new AppError(422, "Alasan penolakan wajib diisi", [
      { field: "alasan", message: "alasan penolakan tidak boleh kosong" },
    ]);
  }

  const existing = await prisma.permintaanMit.findUnique({
    where: { id: permintaanId },
    select: { id: true, wargaId: true, jadwalId: true },
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  if (existing.wargaId !== wargaId) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk menolak permintaan milik warga lain"
    );
  }

  const updated = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(-1::int, ${existing.jadwalId}::int)`;

      const current = await tx.permintaanMit.findUnique({
        where: { id: permintaanId },
        select: { id: true, status: true },
      });

      if (!current) {
        throw new AppError(404, "Permintaan MIT tidak ditemukan");
      }

      if (current.status !== PermintaanStatus.PENDING) {
        throw new AppError(409, "Permintaan sudah dibatalkan atau telah diproses");
      }

      return tx.permintaanMit.update({
        where: { id: permintaanId },
        data: {
          status: PermintaanStatus.REJECTED,
          alasanTolakAtauBatal: alasan,
        },
        include: wargaPermintaanInclude,
      });
    },
    { maxWait: 10000, timeout: 15000 }
  );

  await createNotificationSafe({
    userId: updated.mabaId,
    judul: "Permintaan MIT Ditolak",
    pesan: `${updated.warga.nama} menolak permintaan MIT: ${alasan}`,
    tipe: NotifikasiTipe.REJECTED,
    refPermintaanId: updated.id,
  });

  return serializeWargaPermintaan(updated);
}

export async function completeWargaPermintaan(
  actor: { id: number; role: Role },
  permintaanId: number,
  input: CompleteWargaPermintaanInput
) {
  const ttdDigitalUrl = assertValidSignatureDataUrl(input.ttdDigitalUrl);

  const existing = await prisma.permintaanMit.findUnique({
    where: { id: permintaanId },
    select: { id: true, wargaId: true, jadwalId: true },
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  if (actor.role !== Role.ADMIN && existing.wargaId !== actor.id) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk mengonfirmasi selesai permintaan milik warga lain"
    );
  }

  const completedAt = new Date();

  const updated = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(-1::int, ${existing.jadwalId}::int)`;

      const current = await tx.permintaanMit.findUnique({
        where: { id: permintaanId },
        select: {
          id: true,
          status: true,
          mingguId: true,
          waktuPertemuanFinal: true,
        },
      });

      if (!current) {
        throw new AppError(404, "Permintaan MIT tidak ditemukan");
      }

      if (current.status !== PermintaanStatus.APPROVED) {
        throw new AppError(
          409,
          "Hanya permintaan berstatus APPROVED yang dapat dikonfirmasi selesai"
        );
      }

      const refDateOnly = extractUtcDateOnly(current.waktuPertemuanFinal ?? completedAt);
      const matchedMinggu = await tx.mingguMit.findFirst({
        where: {
          tanggalMulai: { lte: refDateOnly },
          tanggalSelesai: { gte: refDateOnly },
        },
        select: { id: true },
      });

      return tx.permintaanMit.update({
        where: { id: permintaanId },
        data: {
          status: PermintaanStatus.COMPLETED,
          completedAt,
          ttdDigitalUrl,
          mingguId: matchedMinggu?.id ?? current.mingguId,
        },
        include: wargaPermintaanInclude,
      });
    },
    { maxWait: 10000, timeout: 15000 }
  );

  await createNotificationSafe({
    userId: updated.mabaId,
    judul: "Tanda Tangan MIT Sah",
    pesan: `${updated.warga.nama} telah mengonfirmasi pertemuan MIT Anda selesai.`,
    tipe: NotifikasiTipe.COMPLETED,
    refPermintaanId: updated.id,
  });

  return serializeWargaPermintaan(updated);
}

export async function cancelWargaPermintaan(
  wargaId: number,
  permintaanId: number,
  input: CancelWargaPermintaanInput
) {
  const alasan = input.alasan.trim();
  if (!alasan) {
    throw new AppError(422, "Alasan pembatalan wajib diisi", [
      { field: "alasan", message: "alasan pembatalan tidak boleh kosong" },
    ]);
  }

  const existing = await prisma.permintaanMit.findUnique({
    where: { id: permintaanId },
    select: { id: true, wargaId: true, jadwalId: true },
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  if (existing.wargaId !== wargaId) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk membatalkan permintaan milik warga lain"
    );
  }

  const updated = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(-1::int, ${existing.jadwalId}::int)`;

      const current = await tx.permintaanMit.findUnique({
        where: { id: permintaanId },
        include: { jadwal: true },
      });

      if (!current) {
        throw new AppError(404, "Permintaan MIT tidak ditemukan");
      }

      if (current.status === PermintaanStatus.COMPLETED) {
        throw new AppError(400, "Permintaan yang sudah selesai tidak dapat dibatalkan");
      }

      if (current.status !== PermintaanStatus.APPROVED) {
        throw new AppError(409, "Hanya jadwal berstatus APPROVED yang dapat dibatalkan warga");
      }

      const meetingTime =
        current.waktuPertemuanFinal ??
        getSlotStartDateTime(current.jadwal.tanggal, current.jadwal.jamMulai);

      if (meetingTime.getTime() <= Date.now()) {
        throw new AppError(
          400,
          "Jadwal yang sudah melewati waktu pertemuan tidak dapat dibatalkan"
        );
      }

      const cancelled = await tx.permintaanMit.update({
        where: { id: permintaanId },
        data: {
          status: PermintaanStatus.CANCELLED,
          alasanTolakAtauBatal: alasan,
        },
        include: wargaPermintaanInclude,
      });

      if (current.jadwal.status === JadwalStatus.FULL) {
        const remainingFilled = await tx.permintaanMit.count({
          where: {
            jadwalId: current.jadwalId,
            status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
          },
        });

        if (remainingFilled < current.jadwal.kuotaMaks) {
          await tx.jadwalKetersediaan.update({
            where: { id: current.jadwalId },
            data: { status: JadwalStatus.OPEN },
          });
          cancelled.jadwal.status = JadwalStatus.OPEN;
        }
      }

      return cancelled;
    },
    { maxWait: 10000, timeout: 15000 }
  );

  await createNotificationSafe({
    userId: updated.mabaId,
    judul: "Jadwal MIT Dibatalkan Warga",
    pesan: `${updated.warga.nama} membatalkan jadwal MIT: ${alasan}`,
    tipe: NotifikasiTipe.CANCELLED,
    refPermintaanId: updated.id,
  });

  return serializeWargaPermintaan(updated);
}
