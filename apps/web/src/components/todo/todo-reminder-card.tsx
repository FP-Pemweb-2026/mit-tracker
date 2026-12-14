"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ExternalLink,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { MeetingDetailModal } from "@/components/todo/meeting-detail-modal";
import { useAuth } from "@/context/auth-context";
import { isApiError } from "@/lib/api-client";
import { todoApi } from "@/lib/todo-api";
import {
  formatMeetingDateLabel,
  formatMeetingTimeRange,
  getReminderBadge,
  getSafeMapsUrl,
  sortTodoItems,
} from "@/lib/todo-date";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/auth";
import type { TodoItem } from "@/types/todo";

export interface TodoActionHelpers {
  refresh: () => Promise<void>;
  closeModal: () => void;
}

export function TodoReminderCard({
  className,
  refreshKey = 0,
  onCountChange,
  onItemsChange,
  renderItemActions,
  renderModalActions,
}: {
  className?: string;
  refreshKey?: number;
  onCountChange?: (count: number) => void;
  onItemsChange?: (items: TodoItem[]) => void;
  renderItemActions?: (
    item: TodoItem,
    helpers: { refresh: () => Promise<void> },
  ) => ReactNode;
  renderModalActions?: (item: TodoItem, helpers: TodoActionHelpers) => ReactNode;
}) {
  const { user } = useAuth();
  const viewerRole: Role = user?.role ?? "MABA";

  const [items, setItems] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const loadTodo = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await todoApi.list();
        const sorted = sortTodoItems(data);
        setItems(sorted);
        onCountChange?.(sorted.length);
        onItemsChange?.(sorted);
      } catch (err) {
        const message = isApiError(err)
          ? err.message
          : "Gagal memuat daftar jadwal mendatang.";
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onCountChange, onItemsChange],
  );

  useEffect(() => {
    let active = true;

    async function fetchTodo() {
      try {
        const data = await todoApi.list();
        if (!active) return;
        const sorted = sortTodoItems(data);
        setItems(sorted);
        setError(null);
        onCountChange?.(sorted.length);
        onItemsChange?.(sorted);
      } catch (err) {
        if (!active) return;
        const message = isApiError(err)
          ? err.message
          : "Gagal memuat daftar jadwal mendatang.";
        setError(message);
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void fetchTodo();

    return () => {
      active = false;
    };
  }, [onCountChange, onItemsChange, refreshKey]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const firstUpcomingId = useMemo(() => {
    const now = new Date();
    const upcoming = items.find((item) => !getReminderBadge(item, now).isOverdue);
    return upcoming?.id ?? null;
  }, [items]);

  const emptyShortcut =
    viewerRole === "WARGA"
      ? { label: "Kelola Ketersediaan", href: "/warga/jadwal" }
      : { label: "Cari Jadwal Warga", href: "/maba/cari" };

  return (
    <>
      <section className={cn("vec-card flex h-full flex-col overflow-hidden", className)}>
        {/* Card Header */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3.5 py-3 sm:px-4"
        >
          <span className="vec-badge shrink-0 whitespace-nowrap font-mono text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
            <span>JADWAL MENDATANG</span>
          </span>

          <div className="flex shrink-0 items-center gap-2">
            <span className="whitespace-nowrap font-mono text-[11px] font-bold text-[var(--text-secondary)]">
              {loading ? "..." : `${items.length} DISETUJUI`}
            </span>
            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => {
                void loadTodo(true);
              }}
              aria-label="Muat ulang jadwal mendatang"
              title="Muat ulang jadwal"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--btn-bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--btn-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </button>
          </div>
        </div>

        {/* Body States: Loading / Error / Empty / List */}
        <div className="flex flex-1 flex-col">
          {loading ? (
            <div className="space-y-3 p-4" role="status" aria-label="Memuat jadwal mendatang">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  style={{
                    background: "var(--card-soft-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="space-y-2 rounded-[12px] border p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-28 animate-pulse rounded-full bg-[var(--track-bg)]" />
                    <div className="h-3.5 w-14 animate-pulse rounded-full bg-[var(--track-bg)]" />
                  </div>
                  <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--track-bg)]" />
                  <div className="h-3 w-4/5 animate-pulse rounded bg-[var(--track-bg)]" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <div
                style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
                className="flex h-10 w-10 items-center justify-center rounded-full"
              >
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Gagal memuat jadwal
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void loadTodo(false);
                }}
                className="vec-btn px-3.5 py-2 font-mono text-xs font-bold"
              >
                Coba Lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-6 text-center">
              <div
                style={{
                  background: "var(--sky-pale)",
                  color: "var(--sky-deep)",
                  borderColor: "var(--badge-border)",
                }}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border"
              >
                <Calendar className="h-5 w-5" />
              </div>
              <div className="max-w-xs space-y-1">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Belum ada jadwal pertemuan
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {viewerRole === "WARGA"
                    ? "Jadwal yang sudah Anda ACC akan muncul otomatis di sini beserta pengingat waktu."
                    : "Jadwal MIT yang sudah disetujui warga akan tampil otomatis di sini sebagai pengingat."}
                </p>
              </div>
              <Link
                href={emptyShortcut.href}
                className="inline-flex items-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-sm transition-all hover:brightness-105"
              >
                <span>{emptyShortcut.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="flex max-h-[420px] flex-1 flex-col overflow-y-auto">
              {items.map((item) => {
                const isNearest = item.id === firstUpcomingId;
                const badge = getReminderBadge(item, new Date(), isNearest);
                const safeMapsUrl = getSafeMapsUrl(item.gmapsUrlFinal);
                const leadMaba =
                  item.pesertaMaba.find((m) => m.isPengaju) ?? item.pesertaMaba[0];
                const leadWarga = item.pesertaWarga[0];
                const primaryTitle =
                  viewerRole === "WARGA"
                    ? leadMaba
                      ? item.pesertaMaba.length > 1
                        ? `${leadMaba.nama} (+${item.pesertaMaba.length - 1} Maba)`
                        : leadMaba.nama
                      : "Pertemuan MIT"
                    : item.kelompok?.namaKelompok ??
                      (leadWarga ? leadWarga.nama : "Pertemuan MIT");
                const secondaryMeta =
                  viewerRole === "WARGA"
                    ? leadMaba?.nimNrp ??
                      `WK ${String(item.minggu.nomorMinggu).padStart(2, "0")}`
                    : `${item.pesertaWarga.length} Warga · WK ${String(item.minggu.nomorMinggu).padStart(2, "0")}`;
                const dateLabel = formatMeetingDateLabel(item);
                const timeRange = formatMeetingTimeRange(item).replace(" WIB", "");

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(item.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedId(item.id);
                      }
                    }}
                    style={{
                      background: isNearest ? "var(--todo-nearest-bg)" : "transparent",
                      borderBottom: "1px solid var(--divider)",
                      borderLeft: `4px solid ${
                        badge.tone === "overdue"
                          ? "var(--pending)"
                          : isNearest
                            ? "var(--sky-logo)"
                            : "transparent"
                      }`,
                    }}
                    className="flex cursor-pointer flex-col justify-center gap-1.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--todo-nearest-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--sky-logo)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={
                          badge.tone === "overdue"
                            ? {
                                background: "var(--pending-soft)",
                                color: "var(--pending-text)",
                              }
                            : badge.tone === "nearest"
                              ? {
                                  background: "linear-gradient(90deg, #4B667D, #6CA8CA)",
                                  color: "#FFFFFF",
                                }
                              : {
                                  background: "var(--pill-bg)",
                                  color: "var(--pill-text)",
                                }
                        }
                        className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                      >
                        {badge.label}
                      </span>

                      {safeMapsUrl ? (
                        <a
                          href={safeMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-[var(--sky-deep)] hover:underline"
                        >
                          <span>Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                          Detail ›
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        className={cn(
                          "truncate font-bold leading-snug text-[var(--text-primary)]",
                          isNearest ? "text-[16px]" : "text-[15px]",
                        )}
                      >
                        {primaryTitle}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-[var(--sky-deep)]">
                        {secondaryMeta}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      {viewerRole === "WARGA" && (item.pendingMabaIds?.length ?? 0) > 0 && (
                        <span
                          style={{
                            background: "var(--sky-pale)",
                            color: "var(--sky-deep)",
                          }}
                          className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                        >
                          {item.pendingMabaIds?.length} Maba menunggu TTD
                        </span>
                      )}
                      {viewerRole === "MABA" && item.pesertaWarga.length > 0 && (
                        <span className="truncate font-mono text-[10.5px]">
                          {item.pesertaWarga
                            .slice(0, 3)
                            .map((w) => `${w.nama.split(" ")[0]}${w.angkatan ? ` '${String(w.angkatan).slice(-2)}` : ""}`)
                            .join(", ")}
                          {item.pesertaWarga.length > 3
                            ? ` +${item.pesertaWarga.length - 3}`
                            : ""}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sky-logo)]" />
                      <span className="truncate">
                        {dateLabel} ·{" "}
                        <strong className="font-semibold text-[var(--text-primary)]">
                          {timeRange}
                        </strong>{" "}
                        · {item.lokasiFinal?.trim() || "Lokasi menyusul"}
                      </span>
                    </div>

                    {renderItemActions && (
                      <div
                        className="pt-1.5"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {renderItemActions(item, {
                          refresh: () => loadTodo(true),
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Card Footer */}
        {items.length > 0 && (
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex shrink-0 items-center justify-between border-t px-4 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]"
          >
            <span>Klik jadwal untuk melihat detail pertemuan</span>
          </div>
        )}
      </section>

      <MeetingDetailModal
        item={selectedItem}
        viewerRole={viewerRole}
        open={selectedItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedId(null);
          }
        }}
        renderActions={
          renderModalActions
            ? (activeItem) =>
                renderModalActions(activeItem, {
                  refresh: () => loadTodo(true),
                  closeModal: () => setSelectedId(null),
                })
            : undefined
        }
      />
    </>
  );
}
