import { AppError } from "../lib/http";

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";
const MAX_SIGNATURE_BYTES = 500 * 1024;
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

/** Validates a PNG data URL payload for digital signatures (max 500KB decoded). */
export function assertValidSignatureDataUrl(
  raw: string | null | undefined,
  fieldName = "ttdDigitalUrl"
): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;

  if (!trimmed.startsWith(PNG_DATA_URL_PREFIX)) {
    throw new AppError(422, `Format ${fieldName} tidak valid`, [
      {
        field: fieldName,
        message: `${fieldName} wajib diawali dengan data:image/png;base64,`,
      },
    ]);
  }

  const base64Body = trimmed.slice(PNG_DATA_URL_PREFIX.length);
  if (base64Body.length === 0 || base64Body.length % 4 !== 0 || !BASE64_RE.test(base64Body)) {
    throw new AppError(422, `Payload base64 ${fieldName} tidak valid`, [
      { field: fieldName, message: "Isi base64 tanda tangan tidak valid" },
    ]);
  }

  const decodedBytes = Buffer.byteLength(base64Body, "base64");
  if (decodedBytes > MAX_SIGNATURE_BYTES) {
    throw new AppError(422, `Ukuran ${fieldName} melebihi batas maksimal 500KB`, [
      {
        field: fieldName,
        message: "Ukuran tanda tangan digital maksimal 500KB",
      },
    ]);
  }

  return trimmed;
}
