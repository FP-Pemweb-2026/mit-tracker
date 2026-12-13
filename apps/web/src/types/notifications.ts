export type NotificationType =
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
