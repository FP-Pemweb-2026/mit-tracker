import { NotifikasiTipe, PermintaanStatus, Role, type Prisma } from "@prisma/client";
import { getAturanMitConfig } from "../lib/angkatan";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";
import { createNotificationSafe } from "./notifications.service";

export interface CreateMabaPertemuanInput {
  ketersediaanId: number;
  tanggalUsulan: string;
  jamMulaiUsulan: string;
  jamSelesaiUsulan: string;
  lokasiUsulan?: string | null;
  catatanMaba?: string | null;
  mabaIds?: number[];
}

export interface ListMabaPermintaanFilters {
  status?: PermintaanStatus;
  mingguId?: number;
}

export interface CancelMabaPermintaanInput {
  alasan?: string | null;
}

export const pertemuanFullInclude = {
  minggu: {
    select: {
      id: true,
      nomorMinggu: true,
      tanggalMulai: true,
      tanggalSelesai: true,
    },
  },
  ketersediaan: {
    select: {
      id: true,
      kelompokId: true,
      ownerWargaId: true,
      catatanKetersediaan: true,
      lokasiDefault: true,
      gmapsUrlDefault: true,
      kelompok: {
        select: {
          id: true,
          namaKelompok: true,
          kontakPic: true,
          rules: true,
          pic: {
            select: {
              id: true,
              nama: true,
              nimNrp: true,
              angkatan: true,
              noKontak: true,
            },
          },
        },
      },
    },
  },
  pesertaMaba: {
    orderBy: [{ isPengaju: "desc" }, { id: "asc" }],
    include: {
      maba: {
        select: {
          id: true,
          nama: true,
          nimNrp: true,
          noKontak: true,
        },
      },
    },
  },
  pesertaWarga: {
    orderBy: [{ isFromKelompok: "desc" }, { id: "asc" }],
    include: {
      warga: {
        select: {
          id: true,
          nama: true,
          nimNrp: true,
          angkatan: true,
          noKontak: true,
          kelompok: {
            select: { id: true, namaKelompok: true },
          },
        },
      },
    },
  },
  ttdList: {
    orderBy: [{ signedAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      mabaId: true,
      wargaId: true,
      ttdDigitalUrl: true,
      signedAt: true,
    },
  },
} satisfies Prisma.PertemuanMitInclude;

export type PertemuanWithRelations = Prisma.PertemuanMitGetPayload<{
  include: typeof pertemuanFullInclude;
}>;

export function serializePertemuan(item: PertemuanWithRelations) {
  return {
    id: item.id,
    ketersediaanId: item.ketersediaanId,
    mingguId: item.mingguId,
    diajukanOlehId: item.diajukanOlehId,
    tanggalUsulan: formatIsoDate(item.tanggalUsulan),
    jamMulaiUsulan: item.jamMulaiUsulan,
    jamSelesaiUsulan: item.jamSelesaiUsulan,
    lokasiUsulan: item.lokasiUsulan,
    catatanMaba: item.catatanMaba,
    status: item.status,
    alasanTolakAtauBatal: item.alasanTolakAtauBatal,
    waktuPertemuanFinal: item.waktuPertemuanFinal,
    lokasiFinal: item.lokasiFinal,
    gmapsUrlFinal: item.gmapsUrlFinal,
    catatanWarga: item.catatanWarga,
    approvedAt: item.approvedAt,
    completedAt: item.completedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    minggu: {
      id: item.minggu.id,
      nomorMinggu: item.minggu.nomorMinggu,
      tanggalMulai: formatIsoDate(item.minggu.tanggalMulai),
      tanggalSelesai: formatIsoDate(item.minggu.tanggalSelesai),
    },
    kelompok: item.ketersediaan.kelompok,
    ketersediaanInfo: {
      id: item.ketersediaan.id,
      catatanKetersediaan: item.ketersediaan.catatanKetersediaan,
      lokasiDefault: item.ketersediaan.lokasiDefault,
      gmapsUrlDefault: item.ketersediaan.gmapsUrlDefault,
    },
    pesertaMaba: item.pesertaMaba.map((pm) => ({
      id: pm.maba.id,
      nama: pm.maba.nama,
      nimNrp: pm.maba.nimNrp,
      noKontak: pm.maba.noKontak,
      isPengaju: pm.isPengaju,
    })),
    pesertaWarga: item.pesertaWarga.map((pw) => ({
      id: pw.warga.id,
      nama: pw.warga.nama,
      nimNrp: pw.warga.nimNrp,
      angkatan: pw.warga.angkatan,
      noKontak: pw.warga.noKontak,
      kelompok: pw.warga.kelompok,
      isFromKelompok: pw.isFromKelompok,
    })),
    ttdList: item.ttdList,
  };
}

function parseIsoDateStrict(iso: string): Date {
  const trimmed = iso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new AppError(422, "Format tanggalUsulan harus YYYY-MM-DD", [
      { field: "tanggalUsulan", message: "Gunakan format YYYY-MM-DD" },
    ]);
  }
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== trimmed) {
    throw new AppError(422, "tanggalUsulan tidak valid", [
      { field: "tanggalUsulan", message: "Tanggal tidak valid" },
    ]);
  }
  return date;
}

export async function createMabaPermintaan(
  mabaId: number,
  input: CreateMabaPertemuanInput
) {
  const tanggalDate = parseIsoDateStrict(input.tanggalUsulan);
  if (input.jamMulaiUsulan >= input.jamSelesaiUsulan) {
    throw new AppError(422, "Jam selesai harus lebih akhir dari jam mulai", [
      { field: "jamSelesaiUsulan", message: "Jam selesai harus lebih besar dari jam mulai" },
    ]);
  }

  const catatanMaba =
    input.catatanMaba !== undefined && input.catatanMaba !== null
      ? input.catatanMaba.trim() || null
      : null;
  const lokasiUsulan =
    input.lokasiUsulan !== undefined && input.lokasiUsulan !== null
      ? input.lokasiUsulan.trim() || null
      : null;

  const [ketersediaan, aturan] = await Promise.all([
    prisma.ketersediaanMingguan.findUnique({
      where: { id: input.ketersediaanId },
      include: {
        minggu: true,
        kelompok: { select: { id: true, namaKelompok: true } },
        wargaPeserta: {
          select: { wargaId: true, isFromKelompok: true },
        },
      },
    }),
    getAturanMitConfig(),
  ]);

  if (!ketersediaan) {
    throw new AppError(404, "Data ketersediaan warga tidak ditemukan");
  }

  if (!ketersediaan.isAvailable) {
    throw new AppError(
      400,
      "Kelompok/warga ini sedang berstatus TIDAK AVAIL pada minggu tersebut"
    );
  }

  if (ketersediaan.wargaPeserta.length === 0) {
    throw new AppError(
      400,
      "Belum ada warga yang terdaftar hadir pada ketersediaan minggu ini"
    );
  }

  const startIso = formatIsoDate(ketersediaan.minggu.tanggalMulai);
  const endIso = formatIsoDate(ketersediaan.minggu.tanggalSelesai);
  if (input.tanggalUsulan < startIso || input.tanggalUsulan > endIso) {
    throw new AppError(
      422,
      `Tanggal usulan harus berada dalam rentang Minggu ${ketersediaan.minggu.nomorMinggu} (${startIso} s.d. ${endIso})`,
      [
        {
          field: "tanggalUsulan",
          message: `Tanggal harus antara ${startIso} dan ${endIso}`,
        },
      ]
    );
  }

  const requestedMabaIds = Array.from(
    new Set([mabaId, ...(input.mabaIds ?? [])])
  );
  const mabaUsers = await prisma.user.findMany({
    where: { id: { in: requestedMabaIds } },
    select: { id: true, nama: true, role: true },
  });

  if (mabaUsers.length !== requestedMabaIds.length) {
    throw new AppError(422, "Sebagian akun maba tidak ditemukan", [
      { field: "mabaIds", message: "Terdapat ID maba yang tidak valid" },
    ]);
  }
  const nonMaba = mabaUsers.find((u) => u.role !== Role.MABA);
  if (nonMaba) {
    throw new AppError(
      422,
      `User "${nonMaba.nama}" ber-role ${nonMaba.role}, bukan MABA`,
      [{ field: "mabaIds", message: "Semua peserta maba harus ber-role MABA" }]
    );
  }

  // Check if requester already received TTD from EVERY warga in this availability
  const wargaIds = ketersediaan.wargaPeserta.map((w) => w.wargaId);
  const existingTtds = await prisma.ttdPertemuan.findMany({
    where: { mabaId, wargaId: { in: wargaIds } },
    select: { wargaId: true },
  });
  const signedSet = new Set(existingTtds.map((t) => t.wargaId));
  if (wargaIds.every((id) => signedSet.has(id))) {
    throw new AppError(
      409,
      "Anda sudah memperoleh tanda tangan sah dari seluruh warga pada ketersediaan ini"
    );
  }

  const warnings: string[] = [];
  if (requestedMabaIds.length > aturan.warnMaxMabaPerForum) {
    warnings.push(
      `Jumlah peserta (${requestedMabaIds.length} maba) melebihi anjuran maksimal ${aturan.warnMaxMabaPerForum} maba per forum.`
    );
  }
  if (input.jamSelesaiUsulan > aturan.warnJamSelesaiMaks) {
    warnings.push(
      `Jam selesai (${input.jamSelesaiUsulan}) melewati batas anjuran ${aturan.warnJamSelesaiMaks} WIB.`
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const pertemuan = await tx.pertemuanMit.create({
      data: {
        ketersediaanId: ketersediaan.id,
        mingguId: ketersediaan.mingguId,
        diajukanOlehId: mabaId,
        tanggalUsulan: tanggalDate,
        jamMulaiUsulan: input.jamMulaiUsulan,
        jamSelesaiUsulan: input.jamSelesaiUsulan,
        lokasiUsulan,
        catatanMaba,
        status: PermintaanStatus.PENDING,
        pesertaMaba: {
          create: requestedMabaIds.map((id) => ({
            mabaId: id,
            isPengaju: id === mabaId,
          })),
        },
        pesertaWarga: {
          create: ketersediaan.wargaPeserta.map((wp) => ({
            wargaId: wp.wargaId,
            isFromKelompok: wp.isFromKelompok,
          })),
        },
      },
      include: pertemuanFullInclude,
    });

    return pertemuan;
  });

  const serialized = serializePertemuan(created);
  const pengajuNama =
    mabaUsers.find((u) => u.id === mabaId)?.nama ?? "Mahasiswa Baru";
  const groupSuffix =
    requestedMabaIds.length > 1
      ? ` bersama ${requestedMabaIds.length - 1} teman maba lainnya`
      : "";

  await Promise.all([
    ...created.pesertaWarga.map((pw) =>
      createNotificationSafe({
        userId: pw.wargaId,
        judul: "Request Jadwal MIT Baru",
        pesan: `${pengajuNama}${groupSuffix} mengajukan jadwal MIT pada ${serialized.tanggalUsulan} (${serialized.jamMulaiUsulan}–${serialized.jamSelesaiUsulan}).`,
        tipe: NotifikasiTipe.REQUEST,
        refPertemuanId: created.id,
      })
    ),
    ...created.pesertaMaba
      .filter((pm) => pm.mabaId !== mabaId)
      .map((pm) =>
        createNotificationSafe({
          userId: pm.mabaId,
          judul: "Anda Diajak ke Request Jadwal MIT",
          pesan: `${pengajuNama} mengajak Anda dalam pengajuan MIT ke ${
            serialized.kelompok?.namaKelompok ?? "Warga"
          } pada ${serialized.tanggalUsulan} (${serialized.jamMulaiUsulan}–${serialized.jamSelesaiUsulan}).`,
          tipe: NotifikasiTipe.REQUEST,
          refPertemuanId: created.id,
        })
      ),
  ]);

  return {
    ...serialized,
    warnings,
  };
}

export async function listMabaPermintaan(
  mabaId: number,
  filters: ListMabaPermintaanFilters
) {
  const rows = await prisma.pertemuanMit.findMany({
    where: {
      pesertaMaba: { some: { mabaId } },
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.mingguId !== undefined ? { mingguId: filters.mingguId } : {}),
    },
    include: pertemuanFullInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  return rows.map(serializePertemuan);
}

export async function cancelMabaPermintaan(
  mabaId: number,
  pertemuanId: number,
  input: CancelMabaPermintaanInput
) {
  const existing = await prisma.pertemuanMit.findUnique({
    where: { id: pertemuanId },
    include: pertemuanFullInclude,
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  const isParticipant = existing.pesertaMaba.some((pm) => pm.mabaId === mabaId);
  if (!isParticipant) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk membatalkan permintaan MIT milik maba lain"
    );
  }

  if (existing.diajukanOlehId !== mabaId) {
    throw new AppError(
      403,
      "Hanya maba perwakilan pengaju yang dapat membatalkan pengajuan grup ini"
    );
  }

  if (
    existing.status !== PermintaanStatus.PENDING &&
    existing.status !== PermintaanStatus.APPROVED
  ) {
    throw new AppError(
      409,
      `Permintaan dengan status ${existing.status} tidak dapat dibatalkan`
    );
  }

  const alasan =
    input.alasan !== undefined && input.alasan !== null
      ? input.alasan.trim() || null
      : null;

  if (existing.status === PermintaanStatus.APPROVED) {
    if (!alasan) {
      throw new AppError(
        422,
        "Alasan pembatalan wajib diisi untuk jadwal yang sudah disetujui (ACC)",
        [
          {
            field: "alasan",
            message: "Alasan pembatalan wajib diisi untuk jadwal berstatus APPROVED",
          },
        ]
      );
    }
  }

  const updated = await prisma.pertemuanMit.update({
    where: { id: pertemuanId },
    data: {
      status: PermintaanStatus.CANCELLED,
      alasanTolakAtauBatal: alasan,
    },
    include: pertemuanFullInclude,
  });

  const pengajuNama =
    existing.pesertaMaba.find((pm) => pm.mabaId === mabaId)?.maba.nama ?? "Maba";

  await Promise.all([
    ...updated.pesertaWarga.map((pw) =>
      createNotificationSafe({
        userId: pw.wargaId,
        judul: "Permintaan MIT Dibatalkan",
        pesan: `${pengajuNama} membatalkan pengajuan MIT${alasan ? `: ${alasan}` : "."}`,
        tipe: NotifikasiTipe.CANCELLED,
        refPertemuanId: updated.id,
      })
    ),
    ...updated.pesertaMaba
      .filter((pm) => pm.mabaId !== mabaId)
      .map((pm) =>
        createNotificationSafe({
          userId: pm.mabaId,
          judul: "Jadwal Grup MIT Dibatalkan",
          pesan: `${pengajuNama} membatalkan pertemuan MIT${alasan ? `: ${alasan}` : "."}`,
          tipe: NotifikasiTipe.CANCELLED,
          refPertemuanId: updated.id,
        })
      ),
  ]);

  return serializePertemuan(updated);
}
