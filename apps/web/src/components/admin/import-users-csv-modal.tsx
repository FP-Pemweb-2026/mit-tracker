"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { isApiError } from "@/lib/api-client";
import {
  downloadAdminUsersCsvTemplate,
  formatFileSize,
  MAX_CSV_FILE_SIZE_LABEL,
  validateCsvUploadFile,
} from "@/lib/admin-users-validation";
import type { CsvImportResult } from "@/types/admin-users";

interface ImportUsersCsvModalProps {
  onClose: () => void;
  onImportCsv: (file: File) => Promise<CsvImportResult>;
}

export function ImportUsersCsvModal({
  onClose,
  onImportCsv,
}: ImportUsersCsvModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<CsvImportResult | null>(
    null,
  );

  function handleSelectFile(file: File | null) {
    setImportResult(null);
    if (!file) {
      setSelectedFile(null);
      setValidationError(null);
      return;
    }

    const err = validateCsvUploadFile(file);
    if (err) {
      setSelectedFile(null);
      setValidationError(err);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setSelectedFile(file);
    setValidationError(null);
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    handleSelectFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!uploading) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    const file = event.dataTransfer.files?.[0] ?? null;
    handleSelectFile(file);
  }

  async function handleUpload() {
    if (uploading) return;
    const err = validateCsvUploadFile(selectedFile);
    if (err || !selectedFile) {
      setValidationError(err ?? "Silakan pilih file CSV terlebih dahulu.");
      return;
    }

    setUploading(true);
    setValidationError(null);

    try {
      const result = await onImportCsv(selectedFile);
      setImportResult(result);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal memproses file CSV. Periksa kembali format file Anda.";
      setValidationError(msg);
    } finally {
      setUploading(false);
    }
  }

  function handleResetForNewUpload() {
    setSelectedFile(null);
    setImportResult(null);
    setValidationError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-csv-modal-title"
      style={{ background: "var(--modal-backdrop)" }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="vec-card flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-hidden">
        {/* Header */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5"
        >
          <div className="flex items-center gap-2.5">
            <div
              style={{
                background: "var(--sky-pale)",
                color: "var(--sky-deep)",
              }}
              className="flex h-8 w-8 items-center justify-center rounded-[10px]"
            >
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="import-csv-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                Import Akun Massal (CSV)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Unggah file `.csv` untuk mendaftarkan banyak akun peserta sekaligus.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Tutup modal import CSV"
            className="vec-btn flex h-8 w-8 items-center justify-center disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {/* Template Download Banner */}
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--border-strong)",
            }}
            className="flex flex-col justify-between gap-3 rounded-[12px] border p-3.5 sm:flex-row sm:items-center"
          >
            <div className="space-y-1 text-xs">
              <p className="font-bold text-[var(--text-primary)]">
                Format Kolom CSV
              </p>
              <p className="text-[var(--text-secondary)]">
                Wajib:{" "}
                <code className="font-mono font-semibold text-[var(--text-primary)]">
                  nim_nrp, nama, email, role, password
                </code>
              </p>
              <p className="text-[var(--text-muted)]">
                Opsional:{" "}
                <code className="font-mono">
                  angkatan, nama_kelompok, no_kontak
                </code>{" "}
                · Maks. {MAX_CSV_FILE_SIZE_LABEL}
              </p>
            </div>

            <button
              type="button"
              onClick={downloadAdminUsersCsvTemplate}
              className="vec-btn inline-flex shrink-0 items-center gap-1.5 self-start px-3 py-2 font-mono text-xs font-bold sm:self-center"
            >
              <Download className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>Download Template CSV</span>
            </button>
          </div>

          {/* Dropzone / File Picker */}
          {!importResult && (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              style={{
                background: isDragging
                  ? "var(--sky-pale)"
                  : "var(--card-soft-bg)",
                borderColor: isDragging
                  ? "var(--sky-deep)"
                  : "var(--border-strong)",
              }}
              className="flex flex-col items-center justify-center gap-2.5 rounded-[14px] border-2 border-dashed px-4 py-7 text-center transition-colors"
            >
              <div
                style={{
                  background: "var(--pill-bg)",
                  color: "var(--sky-deep)",
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full"
              >
                <Upload className="h-5 w-5" />
              </div>

              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono text-xs text-[var(--text-secondary)]">
                    {formatFileSize(selectedFile.size)} · Siap diunggah
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Tarik & lepas file CSV di sini, atau klik untuk memilih
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Hanya file <code>.csv</code> dengan ukuran maksimal{" "}
                    {MAX_CSV_FILE_SIZE_LABEL}
                  </p>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileInputChange}
                disabled={uploading}
                className="sr-only"
                id="admin-users-csv-input"
              />
              <label
                htmlFor="admin-users-csv-input"
                className="vec-btn mt-1 inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-1.5 font-mono text-xs font-bold"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{selectedFile ? "Ganti File CSV" : "Pilih File CSV"}</span>
              </label>
            </div>
          )}

          {/* Validation / Server Error */}
          {validationError && (
            <div
              role="alert"
              style={{
                background: "var(--alert-soft)",
                color: "var(--alert)",
                borderColor: "var(--alert)",
              }}
              className="flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Import Result Summary (including partial import) */}
          {importResult && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  style={{
                    background: "var(--done-soft)",
                    color: "var(--done)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-bold tabular-nums"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Berhasil: {importResult.imported}</span>
                </span>

                <span
                  style={{
                    background:
                      importResult.failed > 0
                        ? "var(--alert-soft)"
                        : "var(--pill-bg)",
                    color:
                      importResult.failed > 0
                        ? "var(--alert)"
                        : "var(--text-secondary)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-bold tabular-nums"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Gagal: {importResult.failed}</span>
                </span>
              </div>

              {importResult.failed === 0 ? (
                <div
                  style={{
                    background: "var(--done-soft)",
                    color: "var(--done)",
                  }}
                  className="rounded-[12px] px-4 py-3 text-xs font-semibold"
                >
                  Semua baris ({importResult.imported} akun) berhasil diimport
                  tanpa error!
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Detail Error Per Baris ({importResult.errors.length} baris
                    perlu diperbaiki):
                  </p>
                  <div
                    style={{ borderColor: "var(--divider)" }}
                    className="max-h-56 overflow-y-auto rounded-[12px] border"
                  >
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr
                          style={{
                            background: "var(--pill-bg)",
                            borderColor: "var(--divider)",
                          }}
                          className="sticky top-0 border-b font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          <th className="w-24 px-3 py-2">Baris</th>
                          <th className="px-3 py-2">Alasan Error</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importResult.errors.map((err, idx) => (
                          <tr
                            key={`${err.row}-${idx}`}
                            style={{ borderColor: "var(--divider)" }}
                            className="border-b last:border-b-0"
                          >
                            <td className="px-3 py-2 font-mono font-bold text-[var(--text-primary)] tabular-nums">
                              Baris #{err.row}
                            </td>
                            <td
                              style={{ color: "var(--alert)" }}
                              className="px-3 py-2 font-medium"
                            >
                              {err.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3.5"
        >
          {importResult ? (
            <>
              <button
                type="button"
                onClick={handleResetForNewUpload}
                className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Upload CSV Lain</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)]"
              >
                Selesai
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={uploading}
                onClick={onClose}
                className="vec-btn px-4 py-2 font-mono text-xs font-bold disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!selectedFile || uploading}
                onClick={handleUpload}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{uploading ? "Mengimpor..." : "Upload & Import"}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
