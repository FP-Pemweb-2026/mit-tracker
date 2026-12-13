export interface KelompokFormValues {
  namaKelompok: string;
  deskripsi: string;
  targetMinKomposisi: string;
}

export type KelompokFormErrors = Partial<
  Record<keyof KelompokFormValues, string>
>;

export function padTwoDigits(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function validateTargetKomposisi(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return "Target minimal komposisi wajib diisi (minimal 0).";
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return "Target minimal komposisi harus berupa bilangan bulat.";
  }
  if (num < 0) {
    return "Target minimal komposisi tidak boleh angka negatif.";
  }
  return undefined;
}

export function validateKelompokForm(
  values: KelompokFormValues,
): KelompokFormErrors {
  const errors: KelompokFormErrors = {};

  const nama = values.namaKelompok.trim();
  if (!nama) {
    errors.namaKelompok = "Nama kelompok wajib diisi.";
  } else if (nama.length > 100) {
    errors.namaKelompok = "Nama kelompok maksimal 100 karakter.";
  }

  if (values.deskripsi.trim().length > 500) {
    errors.deskripsi = "Deskripsi maksimal 500 karakter.";
  }

  const targetError = validateTargetKomposisi(values.targetMinKomposisi);
  if (targetError) {
    errors.targetMinKomposisi = targetError;
  }

  return errors;
}
