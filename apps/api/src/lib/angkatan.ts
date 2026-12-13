import { Role } from "@prisma/client";
import { AppError } from "./http";
import { prisma } from "./prisma";

export const MIN_ANGKATAN_YEAR = 2015;
export const MAX_ANGKATAN_YEAR = 2035;

/**
 * Extracts angkatan year from NRP digits 5-6 (e.g. 5027241047 -> 2024)
 * when within the valid 2015..2035 range.
 */
export function inferAngkatanFromNimNrp(nimNrp: string): number | null {
  const match = /^[0-9]{4}([0-9]{2})/.exec(nimNrp.trim());
  if (!match) return null;
  const year = 2000 + Number(match[1]);
  if (year < MIN_ANGKATAN_YEAR || year > MAX_ANGKATAN_YEAR) return null;
  return year;
}

/** Resolves and validates `angkatan` for user create/update/import. */
export function resolveWargaAngkatan(
  role: Role,
  nimNrp: string,
  explicitAngkatan: number | null | undefined,
  autoInfer = true
): number | null {
  if (role !== Role.WARGA) {
    if (explicitAngkatan !== undefined && explicitAngkatan !== null) {
      throw new AppError(422, "Angkatan hanya dapat ditetapkan untuk akun ber-role WARGA", [
        { field: "angkatan", message: "Hanya role WARGA yang memiliki angkatan" },
      ]);
    }
    return null;
  }

  if (explicitAngkatan !== undefined && explicitAngkatan !== null) {
    return explicitAngkatan;
  }

  return autoInfer ? inferAngkatanFromNimNrp(nimNrp) : null;
}

export interface AturanMitConfig {
  id: number;
  warnMaxMabaPerForum: number;
  warnMaxMabaPerWargaMinggu: number;
  warnJamSelesaiMaks: string;
  updatedAt: Date;
}

/** Fetches singleton AturanMit config, creating defaults if missing. */
export async function getAturanMitConfig(): Promise<AturanMitConfig> {
  return prisma.aturanMit.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      warnMaxMabaPerForum: 4,
      warnMaxMabaPerWargaMinggu: 12,
      warnJamSelesaiMaks: "22:00",
    },
    select: {
      id: true,
      warnMaxMabaPerForum: true,
      warnMaxMabaPerWargaMinggu: true,
      warnJamSelesaiMaks: true,
      updatedAt: true,
    },
  });
}
