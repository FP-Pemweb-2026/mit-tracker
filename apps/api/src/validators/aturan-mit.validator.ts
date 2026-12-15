import { z } from "zod";
import { HH_MM_RE } from "./common.validator";

export const updateAturanSchema = z
  .object({
    warnMaxMabaPerForum: z
      .number()
      .int("Maksimal maba per forum harus bilangan bulat")
      .min(1, "Minimal 1 maba per forum")
      .max(50, "Maksimal 50")
      .optional(),
    warnMaxMabaPerWargaMinggu: z
      .number()
      .int("Maksimal maba per warga/minggu harus bilangan bulat")
      .min(1, "Minimal 1 maba per warga/minggu")
      .max(100, "Maksimal 100")
      .optional(),
    warnJamSelesaiMaks: z
      .string()
      .trim()
      .regex(HH_MM_RE, "Format jam selesai harus HH:MM (contoh 22:00)")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

export type UpdateAturanInput = z.infer<typeof updateAturanSchema>;
