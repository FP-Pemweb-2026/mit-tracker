import type { Request, Response } from "express";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notifications.service";

function parseLimit(raw: unknown): number {
  if (raw === undefined || raw === null) return 20;
  const text = String(raw).trim();
  if (text === "") return 20;
  if (!/^\d+$/.test(text)) {
    throw new AppError(400, "Parameter limit tidak valid", [
      { field: "limit", message: "limit harus berupa bilangan bulat antara 1 sampai 100" },
    ]);
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 1 || value > 100) {
    throw new AppError(400, "Parameter limit tidak valid", [
      { field: "limit", message: "limit harus berupa bilangan bulat antara 1 sampai 100" },
    ]);
  }
  return value;
}

export async function getNotificationsHandler(req: Request, res: Response) {
  const limit = parseLimit(req.query.limit);
  const data = await listUserNotifications(req.user!.id, limit);
  return sendSuccess(res, data, "OK");
}

export async function patchNotificationReadHandler(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const data = await markNotificationRead(req.user!.id, id);
  return sendSuccess(res, data, "Notifikasi ditandai sudah dibaca");
}

export async function patchNotificationsReadAllHandler(req: Request, res: Response) {
  const data = await markAllNotificationsRead(req.user!.id);
  return sendSuccess(res, data, "Semua notifikasi ditandai sudah dibaca");
}
