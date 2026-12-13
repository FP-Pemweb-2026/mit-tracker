import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { AppError, asyncHandler, sendSuccess } from "../lib/http";
import { blacklistToken, signAccessToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";
import { assertValidSignatureDataUrl } from "../lib/signature";
import { requireAuth, requireRole } from "../middleware/auth";

export const authRouter = Router();

const loginSchema = z.object({
  identifier: z
    .string("NIM/NRP atau Email wajib diisi")
    .trim()
    .min(1, "NIM/NRP atau Email wajib diisi"),
  password: z.string("Password wajib diisi").min(1, "Password wajib diisi"),
});

const changePasswordSchema = z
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

const updateSignatureSchema = z.object({
  ttdDigitalUrl: z.string("Data tanda tangan wajib diisi"),
});

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { identifier, password } = loginSchema.parse(req.body ?? {});
    const normalized = identifier.trim();

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: normalized, mode: "insensitive" } },
          { nimNrp: { equals: normalized, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        nimNrp: true,
        nama: true,
        email: true,
        passwordHash: true,
        role: true,
        angkatan: true,
        kelompokId: true,
        noKontak: true,
        savedTtdUrl: true,
        kelompok: {
          select: {
            id: true,
            namaKelompok: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError(401, "Kredensial tidak valid");
    }

    const passwordValid = await Bun.password.verify(password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError(401, "Kredensial tidak valid");
    }

    const accessToken = await signAccessToken(user.id, user.role);

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: COOKIE_MAX_AGE_MS,
      path: "/",
    });

    return sendSuccess(
      res,
      {
        accessToken,
        user: {
          id: user.id,
          nimNrp: user.nimNrp,
          nama: user.nama,
          email: user.email,
          role: user.role,
          angkatan: user.angkatan,
          kelompokId: user.kelompokId,
          noKontak: user.noKontak,
          savedTtdUrl: user.savedTtdUrl,
          kelompok: user.kelompok,
        },
      },
      "Login berhasil"
    );
  })
);

authRouter.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.authToken) {
      await blacklistToken(req.authToken.jti, req.authToken.exp);
    }

    res.clearCookie("accessToken", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    return sendSuccess(res, null, "Logged out");
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nimNrp: true,
        nama: true,
        email: true,
        role: true,
        angkatan: true,
        kelompokId: true,
        noKontak: true,
        savedTtdUrl: true,
        kelompok: {
          select: {
            id: true,
            namaKelompok: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError(404, "Pengguna tidak ditemukan");
    }

    return sendSuccess(res, user, "OK");
  })
);

authRouter.patch(
  "/password",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body ?? {});
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new AppError(404, "Pengguna tidak ditemukan");
    }

    const isCurrentValid = await Bun.password.verify(currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw new AppError(400, "Password saat ini tidak sesuai", [
        { field: "currentPassword", message: "Password saat ini tidak sesuai" },
      ]);
    }

    const newHash = await Bun.password.hash(newPassword, {
      algorithm: "bcrypt",
      cost: 10,
    });

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    return sendSuccess(res, null, "Password updated");
  })
);

// PUT /api/v1/auth/signature (WARGA: simpan/perbarui TTD default)
authRouter.put(
  "/signature",
  requireAuth,
  requireRole(Role.WARGA),
  asyncHandler(async (req, res) => {
    const body = updateSignatureSchema.parse(req.body ?? {});
    const validSignature = assertValidSignatureDataUrl(body.ttdDigitalUrl, "ttdDigitalUrl");
    if (!validSignature) {
      throw new AppError(422, "Tanda tangan tidak boleh kosong", [
        { field: "ttdDigitalUrl", message: "Silakan gambar tanda tangan terlebih dahulu" },
      ]);
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: { savedTtdUrl: validSignature },
      select: {
        id: true,
        savedTtdUrl: true,
      },
    });

    return sendSuccess(res, updated, "Tanda tangan default berhasil disimpan");
  })
);

// DELETE /api/v1/auth/signature (WARGA: hapus TTD tersimpan)
authRouter.delete(
  "/signature",
  requireAuth,
  requireRole(Role.WARGA),
  asyncHandler(async (req, res) => {
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { savedTtdUrl: null },
    });

    return sendSuccess(res, { savedTtdUrl: null }, "Tanda tangan tersimpan berhasil dihapus");
  })
);
