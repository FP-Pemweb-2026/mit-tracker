import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodError } from "zod";

export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors?: FieldError[];

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = "OK",
  statusCode = 200
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors?: FieldError[]
) {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(errors && errors.length > 0 ? { errors } : {}),
  });
}

export function formatZodError(error: ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));
}

export function parseIntParam(value: unknown, fieldName = "id"): number {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!/^\d+$/.test(raw)) {
    throw new AppError(422, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus berupa bilangan bulat positif` },
    ]);
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(422, `Parameter ${fieldName} tidak valid`, [
      { field: fieldName, message: `${fieldName} harus berupa bilangan bulat positif` },
    ]);
  }
  return parsed;
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}
