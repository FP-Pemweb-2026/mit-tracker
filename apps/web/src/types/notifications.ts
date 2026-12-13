export type NotificationType =
  | "REQUEST"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "REMINDER"
  | "COMPLETED"
  | "REQUEST_BARU"
  | "REQUEST_ACC"
  | "REQUEST_DITOLAK"
  | "JADWAL_DIBATALKAN"
  | "TTD_SELESAI"
  | "PENGINGAT_JADWAL"
  | (string & {});

export interface NotificationItem {
  id: number;
  judul: string;
  pesan: string;
  tipe: NotificationType;
  refPermintaanId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsListResponse {
  unreadCount: number;
  items: NotificationItem[];
}

export interface MarkAllNotificationsReadResponse {
  updatedCount: number;
}

export type NotificationStreamEvent =
  | { type: "snapshot"; unreadCount: number; items: NotificationItem[] }
  | { type: "created"; unreadCount: number; item: NotificationItem }
  | { type: "read"; unreadCount: number; notificationId: number }
  | { type: "read_all"; unreadCount: number };
