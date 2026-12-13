"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Check, Loader2, Users, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import {
  buildApproveInitialValues,
  combineDateAndTimeToIso,
  formatSlotTanggal,
  validateApproveForm,
  type ApproveFormErrors,
  type ApproveFormValues,
  type PermintaanGroupInfo,
} from "@/lib/warga-permintaan-validation";
import type {
  ApprovePermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

interface ApprovePermintaanModalProps {
  item: WargaPermintaanItem;
  isSlotFull: boolean;
  groupInfo?: PermintaanGroupInfo;
  onClose: () => void;
  onSubmitApprove: (
    id: number,
    payload: ApprovePermintaanPayload,
  ) => Promise<void>;
  onSlotFull: (jadwalId: number) => void;
}

export function ApprovePermintaanModal({
  item,
  isSlotFull,
  groupInfo,
  onClose,
  onSubmitApprove,
  onSlotFull,
}: ApprovePermintaanModalProps) {
  const [values, setValues] = useState<ApproveFormValues>(() =>
    buildApproveInitialValues(item),
  );
  const [fieldErrors, setFieldErrors] = useState<ApproveFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [quotaConflictMessage, setQuotaConflictMessage] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = useState(false);

  const hasPrefilledLokasi = Boolean(item.jadwal.lokasiDefault?.trim());
  const hasPrefilledGmaps = Boolean(item.jadwal.gmapsUrlDefault?.trim());

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  function updateField<K extends keyof ApproveFormValues>(
    field: K,
    nextValue: ApproveFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateApproveForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setQuotaConflictMessage(null);
    setFieldErrors({});

    const gmapsTrimmed = values.gmapsUrlFinal.trim();
    const catatanTrimmed = values.catatanWarga.trim();
    const payload: ApprovePermintaanPayload = {
      waktuPertemuanFinal: combineDateAndTimeToIso(
        values.tanggalFinal,
        values.jamFinal,
      ),
      lokasiFinal: values.lokasiFinal.trim(),
      ...(gmapsTrimmed ? { gmapsUrlFinal: gmapsTrimmed } : {}),
      ...(catatanTrimmed ? { catatanWarga: catatanTrimmed } : {}),
    };

    try {
      await onSubmitApprove(item.id, payload);
      onClose();
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 409) {
          setQuotaConflictMessage(
            error.message ||
              "Kuota slot ini sudah penuh! Tidak dapat menyetujui permintaan melebihi kuota maksimal.",
          );
          onSlotFull(item.jadwalId);
        } else {
          if (error.errors.length > 0) {
            const mapped: ApproveFormErrors = {};
            for (const errItem of error.errors) {
              if (errItem.field === "waktuPertemuanFinal") {
                mapped.tanggalFinal = errItem.message;
              } else if (errItem.field in values) {
                mapped[errItem.field as keyof ApproveFormValues] =
                  errItem.message;
              }
            }
            setFieldErrors(mapped);
          }
          setFormError(error.message);
        }
      } else {
        setFormError("Terjadi kesalahan saat menyetujui permintaan MIT.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="approve-permintaan-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "var(--modal-backdrop)" }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="vec-card flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between border-b px-5 py-3.5"
          style={{
            background: "var(--topbar-grad)",
            borderColor: "var(--border-soft)",
            color: "#ffffff",
          }}
        >
          <h2
            id="approve-permintaan-title"
            className="font-mono text-xs font-bold uppercase tracking-wider"
          >
            ACC Permintaan MIT
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal ACC"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] border border-white/25 text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 space-y-4 overflow-y-auto p-5"
        >
          {/* Request summary */}
          <div
            className="space-y-1.5 rounded-[12px] border p-3.5 text-xs"
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className="text-sm font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {item.maba.nama}{" "}
                <span
                  className="font-mono text-xs tabular-nums"
                  style={{ color: "var(--sky-deep)" }}
                >
                  ({item.maba.nimNrp})
                </span>
              </p>
              {(isSlotFull || quotaConflictMessage) && (
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                  style={{
                    background: "var(--alert-soft)",
                    color: "var(--alert)",
                  }}
                >
                  Slot Penuh
                </span>
              )}
            </div>
            <p
              className="font-mono text-[11px] tabular-nums"
              style={{ color: "var(--text-secondary)" }}
            >
              Slot asal: {formatSlotTanggal(item.jadwal.tanggal)} ·{" "}
              {item.jadwal.jamMulai} – {item.jadwal.jamSelesai} WIB
            </p>
            {(hasPrefilledLokasi || hasPrefilledGmaps) && (
              <p
                className="font-mono text-[11px] font-bold"
                style={{ color: "var(--done)" }}
              >
                Data default slot terisi otomatis dan tetap dapat diubah sebelum
                ACC.
              </p>
            )}
          </div>

          {/* Group context strip if part of a kodeGrup */}
          {groupInfo && groupInfo.members.length > 1 && (
            <div
              className="space-y-1 rounded-[12px] border px-3.5 py-2.5 text-xs"
              style={{
                background: "var(--sky-pale)",
                borderColor: "var(--badge-border)",
                color: "var(--text-primary)",
              }}
            >
              <p
                className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase"
                style={{ color: "var(--sky-deep)" }}
              >
                <Users className="h-3.5 w-3.5" />
                <span>
                  Bagian dari Grup {groupInfo.kodeGrup} ({groupInfo.quotaNeeded}{" "}
                  kuota)
                </span>
              </p>
              <p style={{ color: "var(--text-secondary)" }}>
                Anggota grup:{" "}
                {groupInfo.members
                  .map((m) => `${m.maba.nama} (${m.maba.nimNrp})`)
                  .join(", ")}
              </p>
            </div>
          )}

          {/* Quota 409 warning */}
          {(quotaConflictMessage || isSlotFull) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] border px-3 py-2.5 text-xs font-medium"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {quotaConflictMessage ??
                  "Slot ini sudah mencapai kuota maksimal. Menyetujui permintaan ini kemungkinan akan ditolak oleh sistem (409)."}
              </span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] border px-3 py-2.5 text-xs font-medium"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Tanggal & Jam Final */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="acc-tanggal-final"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-secondary)" }}
              >
                Tanggal Final{" "}
                <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="acc-tanggal-final"
                type="date"
                value={values.tanggalFinal}
                onChange={(e) => updateField("tanggalFinal", e.target.value)}
                className="mit-input h-10 w-full px-3 text-sm"
                style={
                  fieldErrors.tanggalFinal
                    ? { borderColor: "var(--alert)" }
                    : undefined
                }
                required
              />
              {fieldErrors.tanggalFinal && (
                <p
                  className="text-xs font-medium"
                  style={{ color: "var(--alert)" }}
                >
                  {fieldErrors.tanggalFinal}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="acc-jam-final"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-secondary)" }}
              >
                Jam Final (WIB){" "}
                <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="acc-jam-final"
                type="time"
                value={values.jamFinal}
                onChange={(e) => updateField("jamFinal", e.target.value)}
                className="mit-input h-10 w-full px-3 text-sm"
                style={
                  fieldErrors.jamFinal
                    ? { borderColor: "var(--alert)" }
                    : undefined
                }
                required
              />
              {fieldErrors.jamFinal && (
                <p
                  className="text-xs font-medium"
                  style={{ color: "var(--alert)" }}
                >
                  {fieldErrors.jamFinal}
                </p>
              )}
            </div>
          </div>

          {/* Nama Tempat / Lokasi Final */}
          <div className="space-y-1">
            <label
              htmlFor="acc-lokasi-final"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-secondary)" }}
            >
              Nama Tempat / Lokasi Final{" "}
              <span style={{ color: "var(--alert)" }}>*</span>
            </label>
            <input
              id="acc-lokasi-final"
              type="text"
              maxLength={255}
              placeholder="Mis. Perpus Pusat lt. 2 meja pojok / Kantin Teknik"
              value={values.lokasiFinal}
              onChange={(e) => updateField("lokasiFinal", e.target.value)}
              className="mit-input h-10 w-full px-3 text-sm"
              style={
                fieldErrors.lokasiFinal
                  ? { borderColor: "var(--alert)" }
                  : undefined
              }
              required
            />
            {fieldErrors.lokasiFinal && (
              <p
                className="text-xs font-medium"
                style={{ color: "var(--alert)" }}
              >
                {fieldErrors.lokasiFinal}
              </p>
            )}
          </div>

          {/* Link Google Maps */}
          <div className="space-y-1">
            <label
              htmlFor="acc-gmaps-final"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-secondary)" }}
            >
              Link Google Maps{" "}
              <span
                className="font-normal"
                style={{ color: "var(--text-muted)" }}
              >
                (Opsional, wajib https:// jika diisi)
              </span>
            </label>
            <input
              id="acc-gmaps-final"
              type="url"
              maxLength={500}
              placeholder="https://maps.google.com/?q=..."
              value={values.gmapsUrlFinal}
              onChange={(e) => updateField("gmapsUrlFinal", e.target.value)}
              className="mit-input h-10 w-full px-3 text-sm"
              style={
                fieldErrors.gmapsUrlFinal
                  ? { borderColor: "var(--alert)" }
                  : undefined
              }
            />
            {fieldErrors.gmapsUrlFinal && (
              <p
                className="text-xs font-medium"
                style={{ color: "var(--alert)" }}
              >
                {fieldErrors.gmapsUrlFinal}
              </p>
            )}
          </div>

          {/* Catatan Tambahan */}
          <div className="space-y-1">
            <label
              htmlFor="acc-catatan-warga"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-secondary)" }}
            >
              Catatan Tambahan{" "}
              <span
                className="font-normal"
                style={{ color: "var(--text-muted)" }}
              >
                (Opsional)
              </span>
            </label>
            <textarea
              id="acc-catatan-warga"
              rows={3}
              maxLength={1000}
              placeholder="Mis. Ketemu di meja dekat jendela, jangan lupa bawa buku TTD!"
              value={values.catatanWarga}
              onChange={(e) => updateField("catatanWarga", e.target.value)}
              className="mit-input w-full px-3 py-2 text-sm"
              style={
                fieldErrors.catatanWarga
                  ? { borderColor: "var(--alert)" }
                  : undefined
              }
            />
            {fieldErrors.catatanWarga && (
              <p
                className="text-xs font-medium"
                style={{ color: "var(--alert)" }}
              >
                {fieldErrors.catatanWarga}
              </p>
            )}
          </div>

          {/* Footer actions */}
          <div
            className="flex items-center justify-end gap-2.5 border-t pt-4"
            style={{ borderColor: "var(--divider)" }}
          >
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: "var(--done)" }}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{submitting ? "Memproses..." : "Konfirmasi ACC"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
