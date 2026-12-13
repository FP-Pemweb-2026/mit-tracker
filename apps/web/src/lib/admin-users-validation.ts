import type { AdminUserRole } from "@/types/admin-users";

export const MAX_CSV_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const MAX_CSV_FILE_SIZE_LABEL = "2 MB";

export interface UserFormValues {
  nimNrp: string;
  nama: string;
  email: string;
  password: string;
  role: AdminUserRole;
  angkatan: string; // "" or 4-digit year
  kelompokId: string; // "" or numeric string
  noKontak: string;
}

export interface UserFormErrors {
  nimNrp?: string;
  nama?: string;
  email?: string;
  password?: string;
  role?: string;
  angkatan?: string;
  kelompokId?: string;
  noKontak?: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function padTwoDigits(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  return String(safe).padStart(2, "0");
}

export function validateUserForm(
  values: UserFormValues,
  mode: "create" | "edit",
): UserFormErrors {
  const errors: UserFormErrors = {};

  const nimNrp = values.nimNrp.trim();
  if (!nimNrp) {
    errors.nimNrp = "NIM/NRP wajib diisi.";
  } else if (nimNrp.length > 50) {
    errors.nimNrp = "NIM/NRP maksimal 50 karakter.";
  }

  const nama = values.nama.trim();
  if (!nama) {
    errors.nama = "Nama lengkap wajib diisi.";
  } else if (nama.length > 120) {
    errors.nama = "Nama lengkap maksimal 120 karakter.";
  }

  const email = values.email.trim().toLowerCase();
  if (!email) {
    errors.email = "Email wajib diisi.";
  } else if (!SIMPLE_EMAIL_REGEX.test(email)) {
    errors.email = "Format email tidak valid.";
  }

  if (mode === "create") {
    if (!values.password) {
      errors.password = "Password wajib diisi untuk akun baru.";
    } else if (values.password.length < 8) {
      errors.password = "Password minimal 8 karakter.";
    } else if (values.password.length > 128) {
      errors.password = "Password maksimal 128 karakter.";
    }
  } else if (values.password.length > 0) {
    if (values.password.length < 8) {
      errors.password = "Password baru minimal 8 karakter.";
    } else if (values.password.length > 128) {
      errors.password = "Password maksimal 128 karakter.";
    }
  }

  if (values.role === "WARGA" && values.angkatan.trim() !== "") {
    const num = Number(values.angkatan.trim());
    if (!Number.isInteger(num) || num < 2015 || num > 2035) {
      errors.angkatan = "Angkatan harus tahun antara 2015–2035.";
    }
  }

  if (values.noKontak.trim().length > 30) {
    errors.noKontak = "Nomor kontak maksimal 30 karakter.";
  }

  return errors;
}

export function validateCsvUploadFile(file: File | null): string | null {
  if (!file) {
    return "Silakan pilih file CSV terlebih dahulu.";
  }

  if (!file.name.toLowerCase().endsWith(".csv")) {
    return "Format file tidak didukung. Hanya file dengan ekstensi .csv yang diperbolehkan.";
  }

  if (file.size === 0) {
    return "File CSV kosong. Pastikan file berisi header dan minimal 1 baris data.";
  }

  if (file.size > MAX_CSV_FILE_SIZE_BYTES) {
    return `Ukuran file melebihi batas maksimal ${MAX_CSV_FILE_SIZE_LABEL}.`;
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildCsvTemplateContent(): string {
  const headers = [
    "nim_nrp",
    "nama",
    "email",
    "role",
    "password",
    "angkatan",
    "nama_kelompok",
    "no_kontak",
  ];
  const sampleRows = [
    [
      "5027251001",
      "Contoh Mahasiswa Baru",
      "maba.contoh@its.ac.id",
      "MABA",
      "Password123!",
      "",
      "",
      "081234567890",
    ],
    [
      "5027231001",
      "Contoh Warga Mentor",
      "warga.contoh@its.ac.id",
      "WARGA",
      "Password123!",
      "2023",
      "Kelompok A",
      "081298765432",
    ],
  ];

  return [headers.join(","), ...sampleRows.map((row) => row.join(","))].join(
    "\r\n",
  );
}

export function downloadAdminUsersCsvTemplate(): void {
  const content = buildCsvTemplateContent();
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "template-import-user-mit.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
