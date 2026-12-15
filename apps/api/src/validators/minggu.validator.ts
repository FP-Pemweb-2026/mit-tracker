import { z } from "zod";

export const createMingguSchema = z.object({
  nomorMinggu: z
    .number("Nomor minggu wajib berupa angka")
    .int("Nomor minggu harus bilangan bulat")
    .min(1, "Nomor minggu minimal 1"),
  tanggalMulai: z.string("Tanggal mulai wajib diisi").trim(),
  tanggalSelesai: z.string("Tanggal selesai wajib diisi").trim(),
  targetMinWarga: z
    .number("Target minimal warga harus berupa angka")
    .int("Target minimal warga harus bilangan bulat")
    .min(1, "Target minimal warga minimal 1")
    .optional()
    .default(8),
  isActive: z.boolean().optional().default(false),
});

export const updateMingguSchema = z
  .object({
    nomorMinggu: z
      .number("Nomor minggu harus berupa angka")
      .int("Nomor minggu harus bilangan bulat")
      .min(1, "Nomor minggu minimal 1")
      .optional(),
    tanggalMulai: z.string().trim().optional(),
    tanggalSelesai: z.string().trim().optional(),
    targetMinWarga: z
      .number("Target minimal warga harus berupa angka")
      .int("Target minimal warga harus bilangan bulat")
      .min(1, "Target minimal warga minimal 1")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

export type CreateMingguInput = z.infer<typeof createMingguSchema>;
export type UpdateMingguInput = z.infer<typeof updateMingguSchema>;
