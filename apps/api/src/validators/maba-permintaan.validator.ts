import { z } from "zod";
import { HH_MM_RE, ISO_DATE_RE } from "./common.validator";

export const createPermintaanSchema = z.object({
  ketersediaanId: z
    .number("ketersediaanId wajib berupa angka")
    .int("ketersediaanId harus bilangan bulat")
    .positive("ketersediaanId harus lebih dari 0"),
  tanggalUsulan: z
    .string("tanggalUsulan wajib diisi")
    .trim()
    .regex(ISO_DATE_RE, "Format tanggalUsulan harus YYYY-MM-DD"),
  jamMulaiUsulan: z
    .string("jamMulaiUsulan wajib diisi")
    .trim()
    .regex(HH_MM_RE, "Format jamMulaiUsulan harus HH:MM"),
  jamSelesaiUsulan: z
    .string("jamSelesaiUsulan wajib diisi")
    .trim()
    .regex(HH_MM_RE, "Format jamSelesaiUsulan harus HH:MM"),
  lokasiUsulan: z.string().trim().max(255).nullable().optional(),
  catatanMaba: z.string().trim().max(1000).nullable().optional(),
  mabaIds: z
    .array(z.number().int("mabaId harus bilangan bulat").positive("mabaId tidak valid"))
    .optional(),
});

export const cancelPermintaanSchema = z.object({
  alasan: z.string().trim().max(1000).nullable().optional(),
});
