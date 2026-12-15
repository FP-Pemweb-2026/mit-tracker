import { NotifikasiTipe, PermintaanStatus, Role } from "@prisma/client";
import { getAturanMitConfig } from "./aturan-mit.service";
import { AppError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { assertValidSignatureDataUrl } from "../validators/signature.validator";
import {
  pertemuanFullInclude,
  serializePertemuan,
  type PertemuanWithRelations,
} from "./maba-permintaan.service";
import { createNotificationSafe } from "./notifications.service";

export interface ListWargaPermintaanFilters {
  status?: PermintaanStatus;
  mingguId?: number;
}

export interface ApproveWargaPermintaanInput {
  waktuPertemuanFinal: string;
  lokasiFinal: string;
  gmapsUrlFinal?: string | null;
  catatanWarga?: string | null;
  wargaIds?: number[];
}

export interface RejectWargaPermintaanInput {
  alasan: string;
}

export interface CompleteWargaPermintaanInput {
  mabaIds?: number[];
  useSavedSignature?: boolean;
  ttdDigitalUrl?: string | null;
  saveAsDefault?: boolean;
  wargaIdOverride?: number;
}

export interface CancelWargaPermintaanInput {
  alasan: string;
}

async function assertWargaCanManagePertemuan(
  userId: number,
  pertemuan: PertemuanWithRelations
): Promise<void> {
  if (pertemuan.pesertaWarga.some((pw) => pw.wargaId === userId)) return;
  if (pertemuan.ketersediaan.ownerWargaId === userId) return;

  if (pertemuan.ketersediaan.kelompokId !== null) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { kelompokId: true },
    });
    if (user?.kelompokId === pertemuan.ketersediaan.kelompokId) {
      return;
    }
  }

  throw new AppError(
    403,
    "Anda tidak memiliki izin untuk mengelola permintaan MIT milik warga/kelompok lain"
  );
}

/**
 * Counts how many distinct maba each warga has already signed (TtdPertemuan)
 * or is scheduled to meet (APPROVED PertemuanMit) during the given week.
 */
async function getWargaWeeklyLoadMap(
  wargaIds: number[],
  mingguId: number,
  excludePertemuanId?: number
): Promise<Map<number, number>> {
  if (wargaIds.length === 0) return new Map();

  const [ttdRows, approvedRows] = await Promise.all([
    prisma.ttdPertemuan.findMany({
      where: { mingguId, wargaId: { in: wargaIds } },
      select: { wargaId: true, mabaId: true },
    }),
    prisma.pertemuanMit.findMany({
      where: {
        mingguId,
        status: PermintaanStatus.APPROVED,
        ...(excludePertemuanId !== undefined
          ? { id: { not: excludePertemuanId } }
          : {}),
        pesertaWarga: { some: { wargaId: { in: wargaIds } } },
      },
      select: {
        pesertaWarga: { select: { wargaId: true } },
        pesertaMaba: { select: { mabaId: true } },
      },
    }),
  ]);

  const byWarga = new Map<number, Set<number>>();
  const ensureSet = (wId: number) => {
    let s = byWarga.get(wId);
    if (!s) {
      s = new Set<number>();
      byWarga.set(wId, s);
    }
    return s;
  };

  for (const t of ttdRows) {
    ensureSet(t.wargaId).add(t.mabaId);
  }
  for (const row of approvedRows) {
    for (const pw of row.pesertaWarga) {
      if (!wargaIds.includes(pw.wargaId)) continue;
      const set = ensureSet(pw.wargaId);
      for (const pm of row.pesertaMaba) {
        set.add(pm.mabaId);
      }
    }
  }

  const result = new Map<number, number>();
  for (const wId of wargaIds) {
    result.set(wId, byWarga.get(wId)?.size ?? 0);
  }
  return result;
}

export async function listWargaPermintaan(
  userId: number,
  filters: ListWargaPermintaanFilters
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, kelompokId: true },
  });

  if (!user) {
    throw new AppError(404, "Akun warga tidak ditemukan");
  }

  const rows = await prisma.pertemuanMit.findMany({
    where: {
      OR: [
        { pesertaWarga: { some: { wargaId: userId } } },
        ...(user.kelompokId !== null
          ? [{ ketersediaan: { kelompokId: user.kelompokId } }]
          : [{ ketersediaan: { ownerWargaId: userId } }]),
      ],
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.mingguId !== undefined ? { mingguId: filters.mingguId } : {}),
    },
    include: pertemuanFullInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  // Annotate weekly load & group members for ACC modal flexibility
  const [aturan, groupMembers] = await Promise.all([
    getAturanMitConfig(),
    user.kelompokId !== null
      ? prisma.user.findMany({
          where: { kelompokId: user.kelompokId, role: Role.WARGA },
          orderBy: [{ angkatan: "asc" }, { nama: "asc" }],
          select: {
            id: true,
            nama: true,
            nimNrp: true,
            angkatan: true,
            noKontak: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const weekIds = Array.from(new Set(rows.map((r) => r.mingguId)));
  const allWargaIds = Array.from(
    new Set([
      ...rows.flatMap((r) => r.pesertaWarga.map((pw) => pw.wargaId)),
      ...groupMembers.map((m) => m.id),
    ])
  );

  const loadByWeek = new Map<number, Map<number, number>>();
  await Promise.all(
    weekIds.map(async (wId) => {
      loadByWeek.set(wId, await getWargaWeeklyLoadMap(allWargaIds, wId));
    })
  );

  return rows.map((row) => {
    const serialized = serializePertemuan(row);
    const weekMap = loadByWeek.get(row.mingguId);
    const pesertaWithLoad = serialized.pesertaWarga.map((pw) => ({
      ...pw,
      mingguLoad: weekMap?.get(pw.id) ?? 0,
    }));

    return {
      ...serialized,
      pesertaWarga: pesertaWithLoad,
      aturanWarning: {
        maxMabaPerWargaMinggu: aturan.warnMaxMabaPerWargaMinggu,
        maxJamSelesai: aturan.warnJamSelesaiMaks,
      },
    };
  });
}

export async function approveWargaPermintaan(
  userId: number,
  pertemuanId: number,
  input: ApproveWargaPermintaanInput
) {
  const waktuFinal = new Date(input.waktuPertemuanFinal);
  if (Number.isNaN(waktuFinal.getTime())) {
    throw new AppError(422, "Format waktuPertemuanFinal tidak valid", [
      { field: "waktuPertemuanFinal", message: "Gunakan format ISO-8601 yang valid" },
    ]);
  }

  let gmapsUrlFinal: string | null = null;
  if (input.gmapsUrlFinal !== undefined && input.gmapsUrlFinal !== null) {
    const trimmed = input.gmapsUrlFinal.trim();
    if (trimmed !== "") {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "https:") {
          throw new Error("URL must use https");
        }
        gmapsUrlFinal = trimmed;
      } catch {
        throw new AppError(422, "gmapsUrlFinal harus berupa URL valid dengan awalan https://", [
          { field: "gmapsUrlFinal", message: "Link Google Maps harus valid dan diawali https://" },
        ]);
      }
    }
  }

  const catatanWarga =
    input.catatanWarga !== undefined && input.catatanWarga !== null
      ? input.catatanWarga.trim() || null
      : null;

  const existing = await prisma.pertemuanMit.findUnique({
    where: { id: pertemuanId },
    include: pertemuanFullInclude,
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  await assertWargaCanManagePertemuan(userId, existing);

  if (existing.status !== PermintaanStatus.PENDING) {
    throw new AppError(
      409,
      `Permintaan berstatus ${existing.status} tidak dapat disetujui`
    );
  }

  let finalWargaIds = existing.pesertaWarga.map((pw) => pw.wargaId);
  if (input.wargaIds !== undefined) {
    const unique = Array.from(new Set(input.wargaIds));
    if (unique.length === 0) {
      throw new AppError(422, "Minimal satu warga peserta harus dipilih saat ACC", [
        { field: "wargaIds", message: "Pilih minimal 1 warga yang hadir" },
      ]);
    }
    finalWargaIds = unique;
  }

  const [wargaRecords, aturan, loadMap] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: finalWargaIds }, role: Role.WARGA },
      select: { id: true, nama: true, kelompokId: true },
    }),
    getAturanMitConfig(),
    getWargaWeeklyLoadMap(finalWargaIds, existing.mingguId, existing.id),
  ]);

  if (wargaRecords.length !== finalWargaIds.length) {
    throw new AppError(422, "Daftar wargaIds mengandung user tidak valid atau bukan WARGA", [
      { field: "wargaIds", message: "Semua peserta warga harus ber-role WARGA" },
    ]);
  }

  const kelompokId = existing.ketersediaan.kelompokId;
  const wargaMap = new Map(wargaRecords.map((w) => [w.id, w]));

  const warnings: string[] = [];
  const addedMabaCount = existing.pesertaMaba.length;
  for (const wId of finalWargaIds) {
    const currentLoad = loadMap.get(wId) ?? 0;
    const projected = currentLoad + addedMabaCount;
    if (projected > aturan.warnMaxMabaPerWargaMinggu) {
      const nama = wargaMap.get(wId)?.nama ?? `Warga #${wId}`;
      warnings.push(
        `${nama} akan menangani ${projected} maba di minggu ini (melebihi anjuran maks. ${aturan.warnMaxMabaPerWargaMinggu} maba/minggu).`
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.wargaIds !== undefined) {
      await tx.pertemuanWarga.deleteMany({
        where: { pertemuanId },
      });
      await tx.pertemuanWarga.createMany({
        data: finalWargaIds.map((wId) => ({
          pertemuanId,
          wargaId: wId,
          isFromKelompok:
            kelompokId !== null && wargaMap.get(wId)?.kelompokId === kelompokId,
        })),
      });
    }

    return tx.pertemuanMit.update({
      where: { id: pertemuanId },
      data: {
        status: PermintaanStatus.APPROVED,
        waktuPertemuanFinal: waktuFinal,
        lokasiFinal: input.lokasiFinal.trim(),
        gmapsUrlFinal,
        catatanWarga,
        approvedAt: new Date(),
      },
      include: pertemuanFullInclude,
    });
  });

  const actorNama =
    wargaMap.get(userId)?.nama ??
    updated.pesertaWarga[0]?.warga.nama ??
    "Warga";

  await Promise.all(
    updated.pesertaMaba.map((pm) =>
      createNotificationSafe({
        userId: pm.mabaId,
        judul: "Permintaan MIT Disetujui",
        pesan: `${actorNama} menyetujui jadwal MIT di ${updated.lokasiFinal} (${updated.pesertaWarga.length} warga peserta).`,
        tipe: NotifikasiTipe.APPROVED,
        refPertemuanId: updated.id,
      })
    )
  );

  return {
    ...serializePertemuan(updated),
    warnings,
  };
}

export async function rejectWargaPermintaan(
  userId: number,
  pertemuanId: number,
  input: RejectWargaPermintaanInput
) {
  const existing = await prisma.pertemuanMit.findUnique({
    where: { id: pertemuanId },
    include: pertemuanFullInclude,
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  await assertWargaCanManagePertemuan(userId, existing);

  if (existing.status !== PermintaanStatus.PENDING) {
    throw new AppError(
      409,
      `Permintaan berstatus ${existing.status} tidak dapat ditolak`
    );
  }

  const alasan = input.alasan.trim();
  const updated = await prisma.pertemuanMit.update({
    where: { id: pertemuanId },
    data: {
      status: PermintaanStatus.REJECTED,
      alasanTolakAtauBatal: alasan,
    },
    include: pertemuanFullInclude,
  });

  const actor = await prisma.user.findUnique({
    where: { id: userId },
    select: { nama: true },
  });

  await Promise.all(
    updated.pesertaMaba.map((pm) =>
      createNotificationSafe({
        userId: pm.mabaId,
        judul: "Permintaan MIT Ditolak",
        pesan: `${actor?.nama ?? "Warga"} menolak permintaan MIT: ${alasan}`,
        tipe: NotifikasiTipe.REJECTED,
        refPertemuanId: updated.id,
      })
    )
  );

  return serializePertemuan(updated);
}

export async function completeWargaPermintaan(
  actor: { id: number; role: Role },
  pertemuanId: number,
  input: CompleteWargaPermintaanInput
) {
  const existing = await prisma.pertemuanMit.findUnique({
    where: { id: pertemuanId },
    include: pertemuanFullInclude,
  });

  if (!existing) {
    throw new AppError(404, "Permintaan MIT tidak ditemukan");
  }

  if (existing.status !== PermintaanStatus.APPROVED) {
    throw new AppError(
      409,
      `Hanya pertemuan berstatus APPROVED yang dapat dikonfirmasi selesai (status saat ini: ${existing.status})`
    );
  }

  let signingWargaId = actor.id;
  if (actor.role === Role.ADMIN) {
    signingWargaId =
      input.wargaIdOverride ?? existing.pesertaWarga[0]?.wargaId ?? actor.id;
  } else {
    await assertWargaCanManagePertemuan(actor.id, existing);
  }

  const signingWarga = await prisma.user.findUnique({
    where: { id: signingWargaId },
    select: { id: true, nama: true, role: true, kelompokId: true, savedTtdUrl: true },
  });

  if (!signingWarga || signingWarga.role !== Role.WARGA) {
    throw new AppError(422, "Warga penandatangan tidak valid");
  }

  let resolvedSignatureUrl: string | null = null;
  let updatedSavedTtdUrl = signingWarga.savedTtdUrl;

  if (input.useSavedSignature === true) {
    if (!signingWarga.savedTtdUrl) {
      throw new AppError(
        422,
        "Anda belum memiliki tanda tangan tersimpan. Silakan gambar tanda tangan baru terlebih dahulu.",
        [{ field: "useSavedSignature", message: "Belum ada TTD tersimpan" }]
      );
    }
    resolvedSignatureUrl = signingWarga.savedTtdUrl;
  } else if (input.ttdDigitalUrl !== undefined && input.ttdDigitalUrl !== null) {
    resolvedSignatureUrl = assertValidSignatureDataUrl(input.ttdDigitalUrl);
  }

  const validMabaIdSet = new Set(existing.pesertaMaba.map((pm) => pm.mabaId));
  const targetMabaIds =
    input.mabaIds && input.mabaIds.length > 0
      ? Array.from(new Set(input.mabaIds)).filter((id) => validMabaIdSet.has(id))
      : existing.pesertaMaba.map((pm) => pm.mabaId);

  if (targetMabaIds.length === 0) {
    throw new AppError(422, "Minimal satu maba peserta harus dipilih untuk TTD sah", [
      { field: "mabaIds", message: "Maba peserta tidak valid" },
    ]);
  }

  const newlySignedMabaIds: number[] = [];

  const updated = await prisma.$transaction(async (tx) => {
    // Ensure signingWarga is listed in PertemuanWarga if they joined from same group
    const isInPesertaWarga = existing.pesertaWarga.some(
      (pw) => pw.wargaId === signingWarga.id
    );
    if (!isInPesertaWarga) {
      await tx.pertemuanWarga.create({
        data: {
          pertemuanId,
          wargaId: signingWarga.id,
          isFromKelompok:
            existing.ketersediaan.kelompokId !== null &&
            signingWarga.kelompokId === existing.ketersediaan.kelompokId,
        },
      });
    }

    // Auto-save signature on first sign or when saveAsDefault=true
    if (
      resolvedSignatureUrl &&
      (!signingWarga.savedTtdUrl || input.saveAsDefault === true)
    ) {
      await tx.user.update({
        where: { id: signingWarga.id },
        data: { savedTtdUrl: resolvedSignatureUrl },
      });
      updatedSavedTtdUrl = resolvedSignatureUrl;
    }

    // Record TtdPertemuan per (mabaId, signingWarga.id) obeying 1 Warga = 1 TTD Sah
    const existingPairs = await tx.ttdPertemuan.findMany({
      where: {
        wargaId: signingWarga.id,
        mabaId: { in: targetMabaIds },
      },
      select: { mabaId: true },
    });
    const alreadySignedMaba = new Set(existingPairs.map((p) => p.mabaId));

    for (const mId of targetMabaIds) {
      if (alreadySignedMaba.has(mId)) continue;
      await tx.ttdPertemuan.create({
        data: {
          pertemuanId,
          mabaId: mId,
          wargaId: signingWarga.id,
          mingguId: existing.mingguId,
          ttdDigitalUrl: resolvedSignatureUrl,
        },
      });
      newlySignedMabaIds.push(mId);
    }

    // Check if ALL pesertaWarga x ALL pesertaMaba pairs now have TTD
    const latestPertemuan = await tx.pertemuanMit.findUniqueOrThrow({
      where: { id: pertemuanId },
      include: pertemuanFullInclude,
    });

    const allWargaIds = latestPertemuan.pesertaWarga.map((pw) => pw.wargaId);
    const allMabaIds = latestPertemuan.pesertaMaba.map((pm) => pm.mabaId);
    const allGlobalPairs = await tx.ttdPertemuan.findMany({
      where: {
        wargaId: { in: allWargaIds },
        mabaId: { in: allMabaIds },
      },
      select: { wargaId: true, mabaId: true },
    });
    const pairKeySet = new Set(
      allGlobalPairs.map((p) => `${p.mabaId}:${p.wargaId}`)
    );

    const allCompleted = allMabaIds.every((mId) =>
      allWargaIds.every((wId) => pairKeySet.has(`${mId}:${wId}`))
    );

    if (allCompleted) {
      return tx.pertemuanMit.update({
        where: { id: pertemuanId },
        data: {
          status: PermintaanStatus.COMPLETED,
          completedAt: new Date(),
        },
        include: pertemuanFullInclude,
      });
    }

    return latestPertemuan;
  });

  await Promise.all(
    newlySignedMabaIds.map((mId) =>
      createNotificationSafe({
        userId: mId,
        judul: "Tanda Tangan MIT Sah",
        pesan: `${signingWarga.nama} telah mengonfirmasi pertemuan MIT Anda selesai & TTD sah.`,
        tipe: NotifikasiTipe.COMPLETED,
        refPertemuanId: updated.id,
      })
    )
  );

  return {
    ...serializePertemuan(updated),
    signedCount: newlySignedMabaIds.length,
    savedTtdUrl: updatedSavedTtdUrl,
  };
}

export async function cancelWargaPermintaan(
  userId: number,
  pertemuanId: number,
  input: CancelWargaPermintaanInput
) {
  const existing = await prisma.pertemuanMit.findUnique({
    where: { id: pertemuanId },
    include: pertemuanFullInclude,
  });

  if (!existing) {
    throw new AppError(404, "Pertemuan MIT tidak ditemukan");
  }

  await assertWargaCanManagePertemuan(userId, existing);

  if (existing.status !== PermintaanStatus.APPROVED) {
    throw new AppError(
      409,
      `Hanya jadwal berstatus APPROVED yang dapat dibatalkan oleh warga (status saat ini: ${existing.status})`
    );
  }

  const alasan = input.alasan.trim();
  const updated = await prisma.pertemuanMit.update({
    where: { id: pertemuanId },
    data: {
      status: PermintaanStatus.CANCELLED,
      alasanTolakAtauBatal: alasan,
    },
    include: pertemuanFullInclude,
  });

  const actor = await prisma.user.findUnique({
    where: { id: userId },
    select: { nama: true },
  });

  await Promise.all(
    updated.pesertaMaba.map((pm) =>
      createNotificationSafe({
        userId: pm.mabaId,
        judul: "Jadwal MIT Dibatalkan Warga",
        pesan: `${actor?.nama ?? "Warga"} membatalkan jadwal MIT: ${alasan}`,
        tipe: NotifikasiTipe.CANCELLED,
        refPertemuanId: updated.id,
      })
    )
  );

  return serializePertemuan(updated);
}
