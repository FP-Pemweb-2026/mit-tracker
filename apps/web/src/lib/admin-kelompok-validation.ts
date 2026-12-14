export interface KelompokFormValues {
  namaKelompok: string;
  deskripsi: string;
  picUserId: string;
  kontakPic: string;
  rules: string;
}

export type KelompokFormErrors = Partial<
  Record<keyof KelompokFormValues, string>
>;

export function padTwoDigits(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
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

  if (values.kontakPic.trim().length > 120) {
    errors.kontakPic = "Kontak PIC maksimal 120 karakter.";
  }

  if (values.rules.trim().length > 3000) {
    errors.rules = "Rules kelompok maksimal 3000 karakter.";
  }

  return errors;
}
