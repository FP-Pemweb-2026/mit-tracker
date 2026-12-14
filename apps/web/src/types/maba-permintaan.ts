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

export interface MabaPermintaanItem {
  id: number;
  ketersediaanId: number;
  mingguId: number;
  diajukanOlehId: number;
  tanggalUsulan: string;
  jamMulaiUsulan: string;
  jamSelesaiUsulan: string;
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
  pesertaMaba: TodoPesertaMaba[];
  pesertaWarga: TodoPesertaWarga[];
  ttdList: TodoTtdItem[];
}

export interface CreateMabaPermintaanPayload {
  ketersediaanId: number;
  tanggalUsulan: string;
  jamMulaiUsulan: string;
  jamSelesaiUsulan: string;
  lokasiUsulan?: string | null;
  catatanMaba?: string | null;
  mabaIds?: number[];
}

export interface ListMabaPermintaanParams {
  status?: PermintaanStatus;
  mingguId?: number;
}
