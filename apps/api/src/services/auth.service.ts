import { AppError } from "../lib/http";
import { blacklistToken, signAccessToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";
import type { ChangePasswordInput, LoginInput } from "../validators/auth.validator";
import { assertValidSignatureDataUrl } from "../validators/signature.validator";

const userProfileSelect = {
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
} as const;

export async function loginUser(input: LoginInput) {
  const normalized = input.identifier.trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: normalized, mode: "insensitive" } },
        { nimNrp: { equals: normalized, mode: "insensitive" } },
      ],
    },
    select: {
      ...userProfileSelect,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new AppError(401, "Kredensial tidak valid");
  }

  const passwordValid = await Bun.password.verify(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, "Kredensial tidak valid");
  }

  const accessToken = await signAccessToken(user.id, user.role);

  return {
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
  };
}

export async function logoutUser(authToken?: { jti: string; exp: number }) {
  if (authToken) {
    await blacklistToken(authToken.jti, authToken.exp);
  }
}

export async function getCurrentUser(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userProfileSelect,
  });

  if (!user) {
    throw new AppError(404, "Pengguna tidak ditemukan");
  }

  return user;
}

export async function changeUserPassword(userId: number, input: ChangePasswordInput) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    throw new AppError(404, "Pengguna tidak ditemukan");
  }

  const isCurrentValid = await Bun.password.verify(input.currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError(400, "Password saat ini tidak sesuai", [
      { field: "currentPassword", message: "Password saat ini tidak sesuai" },
    ]);
  }

  const newHash = await Bun.password.hash(input.newPassword, {
    algorithm: "bcrypt",
    cost: 10,
  });

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });
}

export async function updateUserSignature(userId: number, ttdDigitalUrl: string) {
  const validSignature = assertValidSignatureDataUrl(ttdDigitalUrl, "ttdDigitalUrl");
  if (!validSignature) {
    throw new AppError(422, "Tanda tangan tidak boleh kosong", [
      { field: "ttdDigitalUrl", message: "Silakan gambar tanda tangan terlebih dahulu" },
    ]);
  }

  return prisma.user.update({
    where: { id: userId },
    data: { savedTtdUrl: validSignature },
    select: {
      id: true,
      savedTtdUrl: true,
    },
  });
}

export async function deleteUserSignature(userId: number) {
  await prisma.user.update({
    where: { id: userId },
    data: { savedTtdUrl: null },
  });

  return { savedTtdUrl: null };
}
