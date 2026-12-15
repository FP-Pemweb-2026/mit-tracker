import type { MingguMit } from "@prisma/client";
import { formatIsoDate } from "../lib/date";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { parseIsoDate } from "../validators/common.validator";
import type { CreateMingguInput, UpdateMingguInput } from "../validators/minggu.validator";

function serializeMinggu(m: MingguMit) {
  return {
    id: m.id,
    nomorMinggu: m.nomorMinggu,
    tanggalMulai: formatIsoDate(m.tanggalMulai),
    tanggalSelesai: formatIsoDate(m.tanggalSelesai),
    targetMinWarga: m.targetMinWarga,
    isActive: m.isActive,
  };
}

async function assertNoDuplicateAndNoOverlap(
  nomorMinggu: number,
  startDate: Date,
  endDate: Date,
  excludeId?: number
) {
  const duplicateNomor = await prisma.mingguMit.findFirst({
    where: {
      nomorMinggu,
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (duplicateNomor) {
    throw new AppError(409, `Minggu ke-${nomorMinggu} sudah terdaftar`, [
      { field: "nomorMinggu", message: "Nomor minggu sudah digunakan" },
    ]);
  }

  const overlapping = await prisma.mingguMit.findFirst({
    where: {
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      tanggalMulai: { lte: endDate },
      tanggalSelesai: { gte: startDate },
    },
    select: {
      id: true,
      nomorMinggu: true,
      tanggalMulai: true,
      tanggalSelesai: true,
    },
  });

  if (overlapping) {
    throw new AppError(
      409,
      `Rentang tanggal bertabrakan dengan Minggu ${overlapping.nomorMinggu} (${formatIsoDate(
        overlapping.tanggalMulai
      )} s/d ${formatIsoDate(overlapping.tanggalSelesai)})`
    );
  }
}

export async function listMinggu() {
  const rows = await prisma.mingguMit.findMany({
    orderBy: [{ nomorMinggu: "asc" }],
  });
  return rows.map(serializeMinggu);
}

export async function createMinggu(input: CreateMingguInput) {
  const startDate = parseIsoDate(input.tanggalMulai, "tanggalMulai");
  const endDate = parseIsoDate(input.tanggalSelesai, "tanggalSelesai");

  if (endDate < startDate) {
    throw new AppError(422, "Tanggal selesai tidak boleh lebih awal dari tanggal mulai", [
      { field: "tanggalSelesai", message: "Harus >= tanggalMulai" },
    ]);
  }

  await assertNoDuplicateAndNoOverlap(input.nomorMinggu, startDate, endDate);

  const created = await prisma.$transaction(async (tx) => {
    if (input.isActive) {
      await tx.mingguMit.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
    }

    return tx.mingguMit.create({
      data: {
        nomorMinggu: input.nomorMinggu,
        tanggalMulai: startDate,
        tanggalSelesai: endDate,
        targetMinWarga: input.targetMinWarga,
        isActive: input.isActive,
      },
    });
  });

  return serializeMinggu(created);
}

export async function updateMinggu(id: number, input: UpdateMingguInput) {
  const existing = await prisma.mingguMit.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Periode minggu tidak ditemukan");
  }

  const nextNomor = input.nomorMinggu ?? existing.nomorMinggu;
  const nextStart =
    input.tanggalMulai !== undefined
      ? parseIsoDate(input.tanggalMulai, "tanggalMulai")
      : existing.tanggalMulai;
  const nextEnd =
    input.tanggalSelesai !== undefined
      ? parseIsoDate(input.tanggalSelesai, "tanggalSelesai")
      : existing.tanggalSelesai;

  if (nextEnd < nextStart) {
    throw new AppError(422, "Tanggal selesai tidak boleh lebih awal dari tanggal mulai", [
      { field: "tanggalSelesai", message: "Harus >= tanggalMulai" },
    ]);
  }

  await assertNoDuplicateAndNoOverlap(nextNomor, nextStart, nextEnd, id);

  const updated = await prisma.$transaction(async (tx) => {
    if (input.isActive === true) {
      await tx.mingguMit.updateMany({
        where: { id: { not: id }, isActive: true },
        data: { isActive: false },
      });
    }

    return tx.mingguMit.update({
      where: { id },
      data: {
        ...(input.nomorMinggu !== undefined ? { nomorMinggu: input.nomorMinggu } : {}),
        ...(input.tanggalMulai !== undefined ? { tanggalMulai: nextStart } : {}),
        ...(input.tanggalSelesai !== undefined ? { tanggalSelesai: nextEnd } : {}),
        ...(input.targetMinWarga !== undefined ? { targetMinWarga: input.targetMinWarga } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  });

  return serializeMinggu(updated);
}

export async function deleteMinggu(id: number) {
  const existing = await prisma.mingguMit.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          ketersediaanMingguan: true,
          pertemuanMit: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Periode minggu tidak ditemukan");
  }

  if (existing.isActive) {
    throw new AppError(
      409,
      `Tidak dapat menghapus Minggu ${existing.nomorMinggu} karena sedang berstatus aktif. Aktifkan minggu lain terlebih dahulu.`
    );
  }

  if (existing._count.ketersediaanMingguan > 0 || existing._count.pertemuanMit > 0) {
    throw new AppError(
      409,
      `Tidak dapat menghapus Minggu ${existing.nomorMinggu} karena sudah memiliki ${existing._count.ketersediaanMingguan} ketersediaan dan ${existing._count.pertemuanMit} pertemuan MIT.`
    );
  }

  await prisma.mingguMit.delete({ where: { id } });
  return { id };
}
