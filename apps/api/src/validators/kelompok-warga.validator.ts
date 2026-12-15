import { z } from "zod";

export const createKelompokSchema = z.object({
  namaKelompok: z
    .string("Nama kelompok wajib diisi")
    .trim()
    .min(1, "Nama kelompok wajib diisi")
    .max(100, "Nama kelompok maksimal 100 karakter"),
  deskripsi: z
    .string()
    .trim()
    .max(500, "Deskripsi maksimal 500 karakter")
    .optional()
    .nullable(),
  picUserId: z
    .number("PIC harus berupa ID user")
    .int("ID PIC harus bilangan bulat")
    .positive("ID PIC tidak valid")
    .optional()
    .nullable(),
  kontakPic: z
    .string()
    .trim()
    .max(120, "Kontak PIC maksimal 120 karakter")
    .optional()
    .nullable(),
  rules: z
    .string()
    .trim()
    .max(3000, "Rules kelompok maksimal 3000 karakter")
    .optional()
    .nullable(),
});

export const updateKelompokSchema = createKelompokSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

export const mapMembersSchema = z.object({
  wargaIds: z
    .array(z.number().int("ID warga harus bilangan bulat").positive("ID warga tidak valid"))
    .default([]),
  mode: z.enum(["set", "add"]).optional().default("set"),
});

// Field yang boleh diubah sendiri oleh WARGA (namaKelompok TIDAK termasuk).
export const updateOwnKelompokSchema = z
  .object({
    deskripsi: z
      .string()
      .trim()
      .max(500, "Deskripsi maksimal 500 karakter")
      .optional()
      .nullable(),
    picUserId: z
      .number("PIC harus berupa ID user")
      .int("ID PIC harus bilangan bulat")
      .positive("ID PIC tidak valid")
      .optional()
      .nullable(),
    kontakPic: z
      .string()
      .trim()
      .max(120, "Kontak PIC maksimal 120 karakter")
      .optional()
      .nullable(),
    rules: z
      .string()
      .trim()
      .max(3000, "Rules kelompok maksimal 3000 karakter")
      .optional()
      .nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

export type CreateKelompokInput = z.infer<typeof createKelompokSchema>;
export type UpdateKelompokInput = z.infer<typeof updateKelompokSchema>;
export type UpdateOwnKelompokInput = z.infer<typeof updateOwnKelompokSchema>;
export type MapMembersInput = z.infer<typeof mapMembersSchema>;
