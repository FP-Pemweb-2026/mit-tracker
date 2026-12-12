import { JadwalStatus, NotifikasiTipe, PermintaanStatus, type Prisma } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";
import { createNotificationSafe } from "./notifications.service";

export interface CreateMabaPermintaanInput {
  jadwalId: number;
  catatanMaba?: string | null;
}

export interface ListMabaPermintaanFilters {
  status?: PermintaanStatus;
  mingguId?: number;
}

export interface CancelMabaPermintaanInput {
  alasan?: string | null;
}

const mabaPermintaanInclude = {
  maba: {
    select: {
      id: true,
      nama: true,
    },
  },
  warga: {
    select: {
      id: true,
      nama: true,
      nimNrp: true,
      noKontak: true,
      kelompok: {
        select: {
          id: true,
          namaKelompok: true,
        },
      },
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

type MabaPermintaanWithRelations = Prisma.PermintaanMitGetPayload<{
  include: typeof mabaPermintaanInclude;
}>;

function serializeMabaPermintaan(item: MabaPermintaanWithRelations) {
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
    warga: item.warga,
    jadwal: {
      ...item.jadwal,
      tanggal: formatIsoDate(item.jadwal.tanggal),
    },
    minggu: item.minggu,
  };
}

function getSlotStartDateTime(tanggal: Date, jamMulai: string): Date {
  const isoDate = formatIsoDate(tanggal);
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = jamMulai.split(":").map(Number);
  return new Date(year!, month! - 1, day!, hour!, minute!, 0, 0);
}

export async function createMabaPermintaan(
  mabaId: number,
  input: CreateMabaPermintaanInput
) {
  const catatanMaba =
    input.catatanMaba !== undefined && input.catatanMaba !== null
      ? input.catatanMaba.trim() || null
      : null;

  const slotInitial = await prisma.jadwalKetersediaan.findUnique({
    where: { id: input.jadwalId },
    select: { id: true, wargaId: true },
  });

  if (!slotInitial) {
    throw new AppError(404, "Jadwal ketersediaan tidak ditemukan");
  }

  const created = await prisma.$transaction(
    async (tx) => {
      // Serialize concurrent requests for same (mabaId, wargaId) and same jadwal slot in one round-trip
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${mabaId}::int, ${slotInitial.wargaId}::int), pg_advisory_xact_lock(-1::int, ${input.jadwalId}::int)`;

      const [slot, filledCount, duplicate] = await Promise.all([
        tx.jadwalKetersediaan.findUnique({
          where: { id: input.jadwalId },
        }),
        tx.permintaanMit.count({
          where: {
            jadwalId: input.jadwalId,
            status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
          },
        }),
        tx.permintaanMit.findFirst({
          where: {
            mabaId,
            wargaId: slotInitial.wargaId,
            status: {
              in: [
                PermintaanStatus.PENDING,
                PermintaanStatus.APPROVED,
                PermintaanStatus.COMPLETED,
              ],
            },
          },
          select: { id: true, status: true },
        }),
      ]);

      if (!slot) {
        throw new AppError(404, "Jadwal ketersediaan tidak ditemukan");
      }

      if (slot.status === JadwalStatus.CLOSED) {
        throw new AppError(400, "Slot jadwal sudah ditutup oleh warga");
      }

      const slotStart = getSlotStartDateTime(slot.tanggal, slot.jamMulai);
      if (slotStart.getTime() <= Date.now()) {
        throw new AppError(400, "Slot jadwal sudah melewati waktu pertemuan");
      }

      if (slot.status === JadwalStatus.FULL || filledCount >= slot.kuotaMaks) {
        throw new AppError(400, "Kuota slot jadwal sudah penuh");
      }

      if (duplicate) {
        const reason =
          duplicate.status === PermintaanStatus.COMPLETED
            ? "Anda sudah memiliki tanda tangan sah dengan warga ini"
            : duplicate.status === PermintaanStatus.APPROVED
              ? "Anda sudah memiliki jadwal MIT yang disetujui dengan warga ini"
              : "Anda sudah memiliki permintaan yang masih menunggu ACC dari warga ini";
        throw new AppError(409, reason);
      }

      return tx.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId,
          wargaId: slot.wargaId,
          mingguId: slot.mingguId,
          diajukanOlehId: mabaId,
          status: PermintaanStatus.PENDING,
          catatanMaba,
        },
        include: mabaPermintaanInclude,
      });
    },
    { maxWait: 10000, timeout: 15000 }
  );

  const serialized = serializeMabaPermintaan(created);

  await createNotificationSafe({
    userId: created.wargaId,
    judul: "Permintaan MIT Baru",
    pesan: `${created.maba.nama} mengajukan permintaan MIT pada ${serialized.jadwal.tanggal} (${serialized.jadwal.jamMulai}-${serialized.jadwal.jamSelesai}).`,
    tipe: NotifikasiTipe.REQUEST,
    refPermintaanId: created.id,
  });

  return serialized;
}

export async function listMabaPermintaan(
  mabaId: number,
  filters: ListMabaPermintaanFilters
) {
  const rows = await prisma.permintaanMit.findMany({
    where: {
      mabaId,
      ...(filters.status !== undefined ? { status: filters.status } : {}),
      ...(filters.mingguId !== undefined ? { mingguId: filters.mingguId } : {}),
    },
    include: mabaPermintaanInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  return rows.map(serializeMabaPermintaan);
}

export async function cancelMabaPermintaan(
  mabaId: number,
  permintaanId: number,
  input: CancelMabaPermintaanInput
) {
  const alasan =
    input.alasan !== undefined && input.alasan !== null
      ? input.alasan.trim() || null
      : null;

  const existing = await prisma.permintaanMit.findUnique({
    where: { id: permintaanId },
    select: { id: true, mabaId: true, jadwalId: true },
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  if (existing.mabaId !== mabaId) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk membatalkan permintaan milik maba lain"
    );
  }

  const updated = await prisma.$transaction(
    async (tx) => {
      // Serialize concurrent quota updates for the related jadwal slot (schema-independent)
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

      if (
        current.status !== PermintaanStatus.PENDING &&
        current.status !== PermintaanStatus.APPROVED
      ) {
        throw new AppError(400, "Permintaan sudah tidak aktif dan tidak dapat dibatalkan");
      }

      if (current.status === PermintaanStatus.APPROVED) {
        if (!alasan) {
          throw new AppError(
            422,
            "Alasan pembatalan wajib diisi untuk jadwal yang sudah disetujui",
            [{ field: "alasan", message: "alasan wajib diisi saat membatalkan jadwal APPROVED" }]
          );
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
      }

      const cancelled = await tx.permintaanMit.update({
        where: { id: permintaanId },
        data: {
          status: PermintaanStatus.CANCELLED,
          alasanTolakAtauBatal: alasan,
        },
        include: mabaPermintaanInclude,
      });

      // Re-open slot if an APPROVED request was cancelled and the slot was FULL (not CLOSED)
      if (
        current.status === PermintaanStatus.APPROVED &&
        current.jadwal.status === JadwalStatus.FULL
      ) {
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

  const serialized = serializeMabaPermintaan(updated);

  await createNotificationSafe({
    userId: updated.wargaId,
    judul: "Permintaan MIT Dibatalkan",
    pesan: `${updated.maba.nama} membatalkan permintaan MIT${alasan ? `: ${alasan}` : "."}`,
    tipe: NotifikasiTipe.CANCELLED,
    refPermintaanId: updated.id,
  });

  return serialized;
}
