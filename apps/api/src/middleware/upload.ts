import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { AppError } from "../lib/http";

export const MAX_CSV_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const ALLOWED_CSV_MIMES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain",
  "application/octet-stream",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CSV_SIZE_BYTES,
    files: 1,
  },
});

export function handleCsvUpload(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        next(
          new AppError(422, "Ukuran file CSV melebihi batas maksimal 2MB", [
            { field: "file", message: "Maksimal ukuran file adalah 2MB" },
          ])
        );
        return;
      }
      next(
        new AppError(422, `Upload file gagal: ${err.message}`, [
          { field: "file", message: err.message },
        ])
      );
      return;
    }
    next(err);
  });
}
