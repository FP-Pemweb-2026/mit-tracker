export interface TodoKelompok {
  id: number;
  namaKelompok: string;
}

export interface TodoWarga {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
  kelompok: TodoKelompok | null;
}

export interface TodoMaba {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
}

export interface TodoJadwal {
  id: number;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
}

export interface TodoMinggu {
  id: number;
  nomorMinggu: number;
}

export interface TodoItem {
  id: number;
  jadwalId: number;
  mingguId: number;
  status: "APPROVED";
  waktuPertemuanFinal: string | null;
  lokasiFinal: string | null;
  gmapsUrlFinal: string | null;
  catatanWarga: string | null;
  catatanMaba: string | null;
  approvedAt: string | null;
  isOverdue: boolean;
  warga: TodoWarga;
  maba: TodoMaba;
  jadwal: TodoJadwal;
  minggu: TodoMinggu;
}
