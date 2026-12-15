import { z } from "zod";
import { MAX_ANGKATAN_YEAR, MIN_ANGKATAN_YEAR } from "../lib/angkatan";

export const createThresholdSchema = z.object({
  angkatan: z
    .number("Angkatan wajib berupa angka tahun")
    .int("Angkatan harus berupa bilangan bulat")
    .min(MIN_ANGKATAN_YEAR, `Angkatan minimal ${MIN_ANGKATAN_YEAR}`)
    .max(MAX_ANGKATAN_YEAR, `Angkatan maksimal ${MAX_ANGKATAN_YEAR}`),
  targetMinWarga: z
    .number("Target minimal warga wajib berupa angka")
    .int("Target minimal warga harus bilangan bulat")
    .min(0, "Target minimal warga minimal 0")
    .max(1000, "Target minimal warga maksimal 1000"),
});

export const updateThresholdSchema = createThresholdSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

export type CreateThresholdInput = z.infer<typeof createThresholdSchema>;
export type UpdateThresholdInput = z.infer<typeof updateThresholdSchema>;
