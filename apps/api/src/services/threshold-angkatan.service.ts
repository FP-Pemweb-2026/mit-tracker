import { Role } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import type {
  CreateThresholdInput,
  UpdateThresholdInput,
} from "../validators/threshold-angkatan.validator";

export async function listThresholdsWithStats() {
  const [thresholds, wargaByAngkatan] = await Promise.all([
    prisma.thresholdAngkatan.findMany({
      orderBy: [{ angkatan: "asc" }],
    }),
    prisma.user.groupBy({
      by: ["angkatan"],
      where: { role: Role.WARGA, angkatan: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const wargaCountMap = new Map<number, number>();
  for (const row of wargaByAngkatan) {
    if (row.angkatan !== null) {
      wargaCountMap.set(row.angkatan, row._count._all);
    }
  }

  const items = thresholds.map((t) => ({
    id: t.id,
    angkatan: t.angkatan,
    targetMinWarga: t.targetMinWarga,
    jumlahWargaTerdaftar: wargaCountMap.get(t.angkatan) ?? 0,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }));

  const totalTargetWarga = items.reduce((acc, row) => acc + row.targetMinWarga, 0);

  return {
    totalTargetWarga,
    items,
  };
}

export async function createThresholdAngkatan(input: CreateThresholdInput) {
  const existing = await prisma.thresholdAngkatan.findUnique({
    where: { angkatan: input.angkatan },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(409, `Threshold untuk angkatan ${input.angkatan} sudah terdaftar`, [
      { field: "angkatan", message: "Angkatan sudah memiliki aturan threshold" },
    ]);
  }

  const created = await prisma.thresholdAngkatan.create({
    data: {
      angkatan: input.angkatan,
      targetMinWarga: input.targetMinWarga,
    },
  });

  const jumlahWargaTerdaftar = await prisma.user.count({
    where: { role: Role.WARGA, angkatan: created.angkatan },
  });

  return {
    id: created.id,
    angkatan: created.angkatan,
    targetMinWarga: created.targetMinWarga,
    jumlahWargaTerdaftar,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
  };
}

export async function updateThresholdAngkatan(id: number, input: UpdateThresholdInput) {
  const existing = await prisma.thresholdAngkatan.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Threshold angkatan tidak ditemukan");
  }

  if (input.angkatan !== undefined && input.angkatan !== existing.angkatan) {
    const dup = await prisma.thresholdAngkatan.findUnique({
      where: { angkatan: input.angkatan },
      select: { id: true },
    });
    if (dup) {
      throw new AppError(409, `Threshold untuk angkatan ${input.angkatan} sudah terdaftar`, [
        { field: "angkatan", message: "Angkatan sudah memiliki aturan threshold" },
      ]);
    }
  }

  const updated = await prisma.thresholdAngkatan.update({
    where: { id },
    data: {
      ...(input.angkatan !== undefined ? { angkatan: input.angkatan } : {}),
      ...(input.targetMinWarga !== undefined ? { targetMinWarga: input.targetMinWarga } : {}),
    },
  });

  const jumlahWargaTerdaftar = await prisma.user.count({
    where: { role: Role.WARGA, angkatan: updated.angkatan },
  });

  return {
    id: updated.id,
    angkatan: updated.angkatan,
    targetMinWarga: updated.targetMinWarga,
    jumlahWargaTerdaftar,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

export async function deleteThresholdAngkatan(id: number) {
  const existing = await prisma.thresholdAngkatan.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Threshold angkatan tidak ditemukan");
  }

  await prisma.thresholdAngkatan.delete({ where: { id } });
  return { id };
}
