import type { Request, Response } from "express";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeUserNotifications,
  type NotificationStreamEvent,
} from "../services/notifications.service";

const SSE_HEARTBEAT_MS = 25_000;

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

function writeSseEvent(res: Response, event: NotificationStreamEvent) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: notifications\ndata: ${JSON.stringify(event)}\n\n`);
}

export async function streamNotificationsHandler(req: Request, res: Response) {
  const userId = req.user!.id;
  const limit = parseLimit(req.query.limit);

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  let closed = false;
  const unsubscribe = subscribeUserNotifications(userId, (event) => {
    if (!closed) {
      writeSseEvent(res, event);
    }
  });

  const heartbeat = setInterval(() => {
    if (closed || res.writableEnded || res.destroyed) return;
    res.write(": heartbeat\n\n");
  }, SSE_HEARTBEAT_MS);

  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    unsubscribe();
  };

  req.on("close", cleanup);
  res.on("close", cleanup);

  try {
    const initial = await listUserNotifications(userId, limit);
    if (!closed) {
      writeSseEvent(res, {
        type: "snapshot",
        unreadCount: initial.unreadCount,
        items: initial.items,
      });
    }
  } catch {
    cleanup();
    if (!res.writableEnded) {
      res.end();
    }
  }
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
