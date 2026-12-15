import { z } from "zod";

export const loginSchema = z.object({
  identifier: z
    .string("NIM/NRP atau Email wajib diisi")
    .trim()
    .min(1, "NIM/NRP atau Email wajib diisi"),
  password: z.string("Password wajib diisi").min(1, "Password wajib diisi"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string("Password saat ini wajib diisi")
      .min(1, "Password saat ini wajib diisi"),
    newPassword: z
      .string("Password baru wajib diisi")
      .min(8, "Password baru minimal 8 karakter"),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Password baru tidak boleh sama dengan password saat ini",
    path: ["newPassword"],
  });

export const updateSignatureSchema = z.object({
  ttdDigitalUrl: z.string("Data tanda tangan wajib diisi"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateSignatureInput = z.infer<typeof updateSignatureSchema>;
