import { apiClient } from "@/lib/api-client";
import type {
  MarkAllNotificationsReadResponse,
  NotificationItem,
  NotificationsListResponse,
} from "@/types/notifications";

export const notificationsApi = {
  list(limit = 20): Promise<NotificationsListResponse> {
    return apiClient.get<NotificationsListResponse>("/notifications", {
      params: { limit },
    });
  },

  markRead(id: number): Promise<NotificationItem> {
    return apiClient.patch<NotificationItem>(`/notifications/${id}/read`);
  },

  markAllRead(): Promise<MarkAllNotificationsReadResponse> {
    return apiClient.patch<MarkAllNotificationsReadResponse>(
      "/notifications/read-all",
    );
  },
};

/**
 * Formats the unread notification badge:
 * - Returns null when count <= 0 (badge must be hidden)
 * - Returns "99+" when count > 99
 * - Otherwise returns the exact integer string
 */
export function formatNotificationBadgeCount(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const safe = Math.floor(count);
  if (safe > 99) return "99+";
  return String(safe);
}

const SHORT_DATE_ID = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatRelativeNotificationTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Baru saja";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;

  return `${SHORT_DATE_ID.format(date)} WIB`;
}
