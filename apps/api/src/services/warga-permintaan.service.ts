import { JadwalStatus, PermintaanStatus, type Prisma } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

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

export const wargaPermintaanInclude = {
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

  return serializeWargaPermintaan(updated);
}
