import { z } from "zod";

export const upsertKetersediaanSchema = z.object({
  mingguId: z
    .number("mingguId wajib berupa angka")
    .int("mingguId harus bilangan bulat")
    .positive("mingguId harus lebih dari 0"),
  isAvailable: z.boolean("isAvailable wajib berupa boolean"),
  catatanKetersediaan: z.string().trim().max(1500).nullable().optional(),
  lokasiDefault: z.string().trim().max(255).nullable().optional(),
  gmapsUrlDefault: z.string().trim().max(500).nullable().optional(),
  wargaIds: z
    .array(z.number().int("wargaId harus bilangan bulat").positive("wargaId tidak valid"))
    .default([]),
});
