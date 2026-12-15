import { z } from "zod";
import { angkatanFieldSchema, roleSchema } from "./common.validator";

export const createUserSchema = z.object({
  nimNrp: z.string("NIM/NRP wajib diisi").trim().min(1, "NIM/NRP wajib diisi").max(50),
  nama: z.string("Nama wajib diisi").trim().min(1, "Nama wajib diisi").max(120),
  email: z
    .string("Email wajib diisi")
    .trim()
    .toLowerCase()
    .email("Format email tidak valid"),
  password: z
    .string("Password wajib diisi")
    .min(8, "Password minimal 8 karakter")
    .max(128),
  role: roleSchema,
  angkatan: angkatanFieldSchema,
  kelompokId: z.number().int().positive().nullable().optional(),
  noKontak: z.string().trim().max(30).nullable().optional(),
});

export const updateUserSchema = z
  .object({
    nimNrp: z.string().trim().min(1, "NIM/NRP wajib diisi").max(50).optional(),
    nama: z.string().trim().min(1, "Nama wajib diisi").max(120).optional(),
    email: z.string().trim().toLowerCase().email("Format email tidak valid").optional(),
    password: z.string().min(8, "Password minimal 8 karakter").max(128).optional(),
    role: roleSchema.optional(),
    angkatan: angkatanFieldSchema,
    kelompokId: z.number().int().positive().nullable().optional(),
    noKontak: z.string().trim().max(30).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

export const emailValidator = z.string().email();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
