import { JadwalStatus, PermintaanStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export type MabaSlotStatus = "AVAILABLE" | "FULL" | "ALREADY_REQUESTED" | "ALREADY_MET";
export type MabaJadwalSortBy = "tanggal" | "kuotaMaks" | "sisaKuota";
export type SortOrder = "asc" | "desc";

export interface ListMabaJadwalFilters {
  mingguId?: number;
  kelompokId?: number;
  tanggal?: Date;
  search?: string;
  onlyAvailable?: boolean;
  sortBy?: MabaJadwalSortBy;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}

function getTodayUtcDate(): Date {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
}

export async function listMabaJadwal(mabaId: number, filters: ListMabaJadwalFilters) {
  const todayUtc = getTodayUtcDate();

  if (filters.tanggal && filters.tanggal < todayUtc) {
    return [];
  }

  const wargaWhere: Prisma.UserWhereInput = {
    role: Role.WARGA,
    ...(filters.kelompokId !== undefined ? { kelompokId: filters.kelompokId } : {}),
    ...(filters.search
      ? { nama: { contains: filters.search, mode: "insensitive" } }
      : {}),
  };

  const where: Prisma.JadwalKetersediaanWhereInput = {
    status: { not: JadwalStatus.CLOSED },
    tanggal: filters.tanggal ? { equals: filters.tanggal } : { gte: todayUtc },
    ...(filters.mingguId !== undefined ? { mingguId: filters.mingguId } : {}),
    warga: wargaWhere,
  };

  const slots = await prisma.jadwalKetersediaan.findMany({
    where,
    include: {
      warga: {
        select: {
          id: true,
          nama: true,
          nimNrp: true,
          kelompok: {
            select: {
              id: true,
              namaKelompok: true,
            },
          },
        },
      },
    },
    orderBy: [{ tanggal: "asc" }, { jamMulai: "asc" }, { id: "asc" }],
  });

  if (slots.length === 0) {
    return [];
  }

  const slotIds = slots.map((slot) => slot.id);
  const wargaIds = Array.from(new Set(slots.map((slot) => slot.wargaId)));

  const [filledCounts, mabaRequests] = await Promise.all([
    prisma.permintaanMit.groupBy({
      by: ["jadwalId"],
      where: {
        jadwalId: { in: slotIds },
        status: { in: [PermintaanStatus.APPROVED, PermintaanStatus.COMPLETED] },
      },
      _count: { _all: true },
    }),
    prisma.permintaanMit.findMany({
      where: {
        mabaId,
        wargaId: { in: wargaIds },
        status: {
          in: [
            PermintaanStatus.PENDING,
            PermintaanStatus.APPROVED,
            PermintaanStatus.COMPLETED,
          ],
        },
      },
      select: {
        wargaId: true,
        status: true,
      },
    }),
  ]);

  const filledMap = new Map<number, number>();
  for (const row of filledCounts) {
    filledMap.set(row.jadwalId, row._count._all);
  }

  const metWargaIds = new Set<number>();
  const requestedWargaIds = new Set<number>();
  for (const req of mabaRequests) {
    if (
      req.status === PermintaanStatus.APPROVED ||
      req.status === PermintaanStatus.COMPLETED
    ) {
      metWargaIds.add(req.wargaId);
    } else if (req.status === PermintaanStatus.PENDING) {
      requestedWargaIds.add(req.wargaId);
    }
  }

  let items = slots.map((slot) => {
    const terisi = filledMap.get(slot.id) ?? 0;
    const sisaKuota = Math.max(slot.kuotaMaks - terisi, 0);

    let mabaStatus: MabaSlotStatus;
    if (metWargaIds.has(slot.wargaId)) {
      mabaStatus = "ALREADY_MET";
    } else if (requestedWargaIds.has(slot.wargaId)) {
      mabaStatus = "ALREADY_REQUESTED";
    } else if (sisaKuota === 0 || slot.status === JadwalStatus.FULL) {
      mabaStatus = "FULL";
    } else {
      mabaStatus = "AVAILABLE";
    }

    return {
      id: slot.id,
      mingguId: slot.mingguId,
      tanggal: formatIsoDate(slot.tanggal),
      jamMulai: slot.jamMulai,
      jamSelesai: slot.jamSelesai,
      kuotaMaks: slot.kuotaMaks,
      terisi,
      sisaKuota,
      lokasiDefault: slot.lokasiDefault,
      catatanSlot: slot.catatanSlot,
      status: slot.status,
      warga: {
        id: slot.warga.id,
        nama: slot.warga.nama,
        nimNrp: slot.warga.nimNrp,
        kelompok: slot.warga.kelompok,
      },
      mabaStatus,
    };
  });

  if (filters.onlyAvailable) {
    items = items.filter((item) => item.mabaStatus === "AVAILABLE");
  }

  const sortBy = filters.sortBy ?? "tanggal";
  const direction = filters.sortOrder === "desc" ? -1 : 1;

  items.sort((a, b) => {
    let diff = 0;
    if (sortBy === "kuotaMaks") {
      diff = a.kuotaMaks - b.kuotaMaks;
    } else if (sortBy === "sisaKuota") {
      diff = a.sisaKuota - b.sisaKuota;
    } else {
      diff = a.tanggal.localeCompare(b.tanggal);
      if (diff === 0) {
        diff = a.jamMulai.localeCompare(b.jamMulai);
      }
    }

    if (diff !== 0) {
      return diff * direction;
    }

    const fallbackDate = a.tanggal.localeCompare(b.tanggal);
    if (fallbackDate !== 0) return fallbackDate;
    const fallbackTime = a.jamMulai.localeCompare(b.jamMulai);
    if (fallbackTime !== 0) return fallbackTime;
    return a.id - b.id;
  });

  if (filters.page !== undefined || filters.limit !== undefined) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;
    return items.slice(offset, offset + limit);
  }

  return items;
}
