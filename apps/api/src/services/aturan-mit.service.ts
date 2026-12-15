import { prisma } from "../lib/prisma";
import type { UpdateAturanInput } from "../validators/aturan-mit.validator";

export interface AturanMitConfig {
  id: number;
  warnMaxMabaPerForum: number;
  warnMaxMabaPerWargaMinggu: number;
  warnJamSelesaiMaks: string;
  updatedAt: Date;
}

const aturanSelect = {
  id: true,
  warnMaxMabaPerForum: true,
  warnMaxMabaPerWargaMinggu: true,
  warnJamSelesaiMaks: true,
  updatedAt: true,
} as const;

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
    select: aturanSelect,
  });
}

export async function updateAturanMitConfig(input: UpdateAturanInput): Promise<AturanMitConfig> {
  await getAturanMitConfig();

  return prisma.aturanMit.update({
    where: { id: 1 },
    data: {
      ...(input.warnMaxMabaPerForum !== undefined
        ? { warnMaxMabaPerForum: input.warnMaxMabaPerForum }
        : {}),
      ...(input.warnMaxMabaPerWargaMinggu !== undefined
        ? { warnMaxMabaPerWargaMinggu: input.warnMaxMabaPerWargaMinggu }
        : {}),
      ...(input.warnJamSelesaiMaks !== undefined
        ? { warnJamSelesaiMaks: input.warnJamSelesaiMaks }
        : {}),
    },
    select: aturanSelect,
  });
}
