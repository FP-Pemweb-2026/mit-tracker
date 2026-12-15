import { z } from "zod";

export const approvePermintaanSchema = z.object({
  waktuPertemuanFinal: z
    .string("waktuPertemuanFinal wajib diisi")
    .trim()
    .min(1, "waktuPertemuanFinal wajib diisi"),
  lokasiFinal: z
    .string("lokasiFinal wajib diisi")
    .trim()
    .min(1, "lokasiFinal wajib diisi")
    .max(255, "lokasiFinal maksimal 255 karakter"),
  gmapsUrlFinal: z.string().trim().max(500).nullable().optional(),
  catatanWarga: z.string().trim().max(1000).nullable().optional(),
  wargaIds: z
    .array(z.number().int("wargaId harus bilangan bulat").positive("wargaId tidak valid"))
    .optional(),
});

export const rejectPermintaanSchema = z.object({
  alasan: z
    .string("alasan penolakan wajib diisi")
    .trim()
    .min(1, "alasan penolakan wajib diisi")
    .max(1000, "alasan penolakan maksimal 1000 karakter"),
});

export const completePermintaanSchema = z.object({
  mabaIds: z
    .array(z.number().int("mabaId harus bilangan bulat").positive("mabaId tidak valid"))
    .optional(),
  useSavedSignature: z.boolean().optional(),
  ttdDigitalUrl: z.string().trim().nullable().optional(),
  saveAsDefault: z.boolean().optional(),
  wargaIdOverride: z.number().int().positive().optional(),
});

export const cancelWargaPermintaanSchema = z.object({
  alasan: z
    .string("alasan pembatalan wajib diisi")
    .trim()
    .min(1, "alasan pembatalan wajib diisi")
    .max(1000, "alasan pembatalan maksimal 1000 karakter"),
});
