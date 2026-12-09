import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError, formatZodError, sendError } from "../lib/http";

export function notFoundHandler(_req: Request, res: Response) {
  return sendError(res, 404, "Endpoint tidak ditemukan");
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errors);
  }

  if (err instanceof ZodError) {
    return sendError(res, 422, "Validasi gagal", formatZodError(err));
  }

  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
    return sendError(res, 400, "Format JSON body tidak valid");
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return sendError(res, 409, "Data sudah terdaftar (duplikat)");
    }
    if (err.code === "P2003") {
      return sendError(res, 409, "Operasi ditolak karena data masih terhubung dengan relasi lain");
    }
    if (err.code === "P2025") {
      return sendError(res, 404, "Data tidak ditemukan");
    }
  }

  console.error("[api] Unhandled error:", err);
  return sendError(res, 500, "Terjadi kesalahan internal pada server");
}
