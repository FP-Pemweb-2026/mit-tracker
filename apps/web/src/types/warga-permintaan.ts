import type {
  TodoKelompokBrief,
  TodoMinggu,
  TodoPesertaMaba,
  TodoPesertaWarga,
  TodoTtdItem,
} from "@/types/todo";

export type PermintaanStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED";

export interface WargaPermintaanAturanWarning {
  maxMabaPerWargaMinggu: number;
  maxJamSelesai: string;
}

export interface WargaPermintaanItem {
  id: number;
  ketersediaanId: number;
  mingguId: number;
  diajukanOlehId: number;
  tanggalUsulan: string; // YYYY-MM-DD
  jamMulaiUsulan: string; // HH:MM
  jamSelesaiUsulan: string; // HH:MM
  lokasiUsulan: string | null;
  catatanMaba: string | null;
  status: PermintaanStatus;
  alasanTolakAtauBatal: string | null;
  waktuPertemuanFinal: string | null;
  lokasiFinal: string | null;
  gmapsUrlFinal: string | null;
  catatanWarga: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  minggu: TodoMinggu;
  kelompok: TodoKelompokBrief | null;
  ketersediaanInfo: {
    id: number;
    catatanKetersediaan: string | null;
    lokasiDefault: string | null;
    gmapsUrlDefault: string | null;
  } | null;
  pesertaMaba: TodoPesertaMaba[];
  pesertaWarga: TodoPesertaWarga[];
  ttdList: TodoTtdItem[];
  aturanWarning?: WargaPermintaanAturanWarning;
}

export interface ApprovePermintaanPayload {
  waktuPertemuanFinal: string;
  lokasiFinal: string;
  gmapsUrlFinal?: string | null;
  catatanWarga?: string | null;
  wargaIds?: number[];
}

export interface ApprovePermintaanResult extends WargaPermintaanItem {
  warnings: string[];
}

export interface RejectPermintaanPayload {
  alasan: string;
}
