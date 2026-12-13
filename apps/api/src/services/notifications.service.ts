import type { NotifikasiTipe } from "@prisma/client";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { redis } from "../lib/redis";

const UNREAD_CACHE_PREFIX = "notif:unread:";
const UNREAD_CACHE_TTL_SECONDS = 60;

export interface NotificationRecord {
  id: number;
  judul: string;
  pesan: string;
  tipe: NotifikasiTipe;
  refPermintaanId: number | null;
  isRead: boolean;
  createdAt: Date;
}

export type NotificationStreamEvent =
  | { type: "snapshot"; unreadCount: number; items: NotificationRecord[] }
  | { type: "created"; unreadCount: number; item: NotificationRecord }
  | { type: "read"; unreadCount: number; notificationId: number }
  | { type: "read_all"; unreadCount: number };

type NotificationStreamListener = (event: NotificationStreamEvent) => void;

const sseSubscribers = new Map<number, Set<NotificationStreamListener>>();

export function subscribeUserNotifications(
  userId: number,
  listener: NotificationStreamListener
): () => void {
  let set = sseSubscribers.get(userId);
  if (!set) {
    set = new Set();
    sseSubscribers.set(userId, set);
  }
  set.add(listener);

  return () => {
    const current = sseSubscribers.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      sseSubscribers.delete(userId);
    }
  };
}

function publishToUser(userId: number, event: NotificationStreamEvent): void {
  const listeners = sseSubscribers.get(userId);
  if (!listeners || listeners.size === 0) return;
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // Ignore individual broken stream listener errors
    }
  }
}

export interface CreateNotificationInput {
  userId: number;
  judul: string;
  pesan: string;
  tipe: NotifikasiTipe;
  refPermintaanId?: number | null;
}

function getUnreadCacheKey(userId: number): string {
  return `${UNREAD_CACHE_PREFIX}${userId}`;
}

async function ensureRedisConnected(): Promise<boolean> {
  try {
    if (redis.status === "wait") {
      await redis.connect();
    }
    return redis.status === "ready" || redis.status === "connect";
  } catch {
    return false;
  }
}

export async function invalidateUnreadCountCache(userId: number): Promise<void> {
  try {
    const ready = await ensureRedisConnected();
    if (!ready) return;
    await redis.del(getUnreadCacheKey(userId));
  } catch (err) {
    console.warn(
      "[notifications] Failed to invalidate Redis unread cache:",
      err instanceof Error ? err.message : String(err)
    );
  }
}

async function getUnreadCount(userId: number): Promise<number> {
  try {
    const ready = await ensureRedisConnected();
    if (ready) {
      const cached = await redis.get(getUnreadCacheKey(userId));
      if (cached !== null && /^\d+$/.test(cached)) {
        return Number(cached);
      }
    }
  } catch (err) {
    console.warn(
      "[notifications] Redis read failed, falling back to PostgreSQL:",
      err instanceof Error ? err.message : String(err)
    );
  }

  const count = await prisma.notifikasi.count({
    where: {
      userId,
      isRead: false,
    },
  });

  try {
    const ready = await ensureRedisConnected();
    if (ready) {
      await redis.set(
        getUnreadCacheKey(userId),
        String(count),
        "EX",
        UNREAD_CACHE_TTL_SECONDS
      );
    }
  } catch (err) {
    console.warn(
      "[notifications] Failed to populate Redis unread cache:",
      err instanceof Error ? err.message : String(err)
    );
  }

  return count;
}

/**
 * Best-effort notification creation helper.
 * Never throws so temporary DB/Redis notification failures do not fail core MIT transactions.
 */
export async function createNotificationSafe(input: CreateNotificationInput): Promise<void> {
  try {
    const created = await prisma.notifikasi.create({
      data: {
        userId: input.userId,
        judul: input.judul,
        pesan: input.pesan,
        tipe: input.tipe,
        refPermintaanId: input.refPermintaanId ?? null,
      },
      select: {
        id: true,
        judul: true,
        pesan: true,
        tipe: true,
        refPermintaanId: true,
        isRead: true,
        createdAt: true,
      },
    });
    await invalidateUnreadCountCache(input.userId);

    if (sseSubscribers.has(input.userId)) {
      const unreadCount = await getUnreadCount(input.userId);
      publishToUser(input.userId, {
        type: "created",
        unreadCount,
        item: created,
      });
    }
  } catch (err) {
    console.error(
      "[notifications] Failed to create notification:",
      err instanceof Error ? err.message : String(err)
    );
  }
}

export async function listUserNotifications(userId: number, limit = 20) {
  const [unreadCount, items] = await Promise.all([
    getUnreadCount(userId),
    prisma.notifikasi.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      select: {
        id: true,
        judul: true,
        pesan: true,
        tipe: true,
        refPermintaanId: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    unreadCount,
    items,
  };
}

export async function markNotificationRead(userId: number, notificationId: number) {
  const existing = await prisma.notifikasi.findUnique({
    where: { id: notificationId },
  });

  if (!existing) {
    throw new AppError(404, "Notifikasi tidak ditemukan");
  }

  if (existing.userId !== userId) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk membaca notifikasi milik pengguna lain"
    );
  }

  const updated = existing.isRead
    ? existing
    : await prisma.notifikasi.update({
        where: { id: notificationId },
        data: { isRead: true },
      });

  await invalidateUnreadCountCache(userId);

  if (sseSubscribers.has(userId)) {
    const unreadCount = await getUnreadCount(userId);
    publishToUser(userId, {
      type: "read",
      unreadCount,
      notificationId: updated.id,
    });
  }

  return {
    id: updated.id,
    judul: updated.judul,
    pesan: updated.pesan,
    tipe: updated.tipe,
    refPermintaanId: updated.refPermintaanId,
    isRead: updated.isRead,
    createdAt: updated.createdAt,
  };
}

export async function markAllNotificationsRead(userId: number) {
  const result = await prisma.notifikasi.updateMany({
    where: {
      userId,
      isRead: false,
    },
    data: { isRead: true },
  });

  await invalidateUnreadCountCache(userId);

  if (sseSubscribers.has(userId)) {
    publishToUser(userId, {
      type: "read_all",
      unreadCount: 0,
    });
  }

  return {
    updatedCount: result.count,
  };
}
