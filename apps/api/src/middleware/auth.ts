import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/http";
import { isTokenBlacklisted, verifyAccessToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";

export interface AuthenticatedUser {
  id: number;
  nimNrp: string;
  nama: string;
  email: string;
  role: Role;
  kelompokId: number | null;
  noKontak: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authToken?: {
        token: string;
        jti: string;
        exp: number;
      };
    }
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  const cookieToken = req.cookies?.accessToken;
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  return null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError(401, "Autentikasi diperlukan");
    }

    let payload;
    try {
      payload = await verifyAccessToken(token);
    } catch {
      throw new AppError(401, "Token tidak valid atau sudah kedaluwarsa");
    }

    const blacklisted = await isTokenBlacklisted(payload.jti);
    if (blacklisted) {
      throw new AppError(401, "Token sudah tidak berlaku (logged out)");
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new AppError(401, "Token tidak valid");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nimNrp: true,
        nama: true,
        email: true,
        role: true,
        kelompokId: true,
        noKontak: true,
      },
    });

    if (!user) {
      throw new AppError(401, "Pengguna tidak ditemukan");
    }

    req.user = user;
    req.authToken = {
      token,
      jti: payload.jti,
      exp: payload.exp,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, "Autentikasi diperlukan"));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new AppError(403, "Anda tidak memiliki izin untuk mengakses resource ini"));
      return;
    }

    next();
  };
}
