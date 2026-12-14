import { PermintaanStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { pertemuanFullInclude, serializePertemuan } from "./maba-permintaan.service";

export async function listUserTodo(userId: number, role: Role) {
  const where =
    role === Role.MABA
      ? {
          status: PermintaanStatus.APPROVED,
          pesertaMaba: { some: { mabaId: userId } },
        }
      : {
          status: PermintaanStatus.APPROVED,
          pesertaWarga: { some: { wargaId: userId } },
        };

  const rows = await prisma.pertemuanMit.findMany({
    where,
    include: pertemuanFullInclude,
    orderBy: [{ waktuPertemuanFinal: "asc" }, { id: "asc" }],
  });

  if (rows.length === 0) {
    return [];
  }

  // Query global TtdPertemuan across involved maba & warga so we accurately show pending vs signed
  const allMabaIds = Array.from(
    new Set(rows.flatMap((r) => r.pesertaMaba.map((pm) => pm.mabaId)))
  );
  const allWargaIds = Array.from(
    new Set(rows.flatMap((r) => r.pesertaWarga.map((pw) => pw.wargaId)))
  );

  const globalTtds =
    allMabaIds.length > 0 && allWargaIds.length > 0
      ? await prisma.ttdPertemuan.findMany({
          where: {
            mabaId: { in: allMabaIds },
            wargaId: { in: allWargaIds },
          },
          select: { mabaId: true, wargaId: true },
        })
      : [];

  const signedPairs = new Set(
    globalTtds.map((t) => `${t.mabaId}:${t.wargaId}`)
  );

  const nowMs = Date.now();
  const result = [];

  for (const row of rows) {
    const serialized = serializePertemuan(row);
    const isOverdue =
      row.waktuPertemuanFinal !== null && row.waktuPertemuanFinal.getTime() < nowMs;

    if (role === Role.WARGA) {
      const signedMabaIds: number[] = [];
      const pendingMabaIds: number[] = [];
      for (const pm of serialized.pesertaMaba) {
        if (signedPairs.has(`${pm.id}:${userId}`)) {
          signedMabaIds.push(pm.id);
        } else {
          pendingMabaIds.push(pm.id);
        }
      }
      // Hide from this warga's To-Do once all participating maba have been signed by this warga
      if (pendingMabaIds.length === 0) {
        continue;
      }

      result.push({
        ...serialized,
        isOverdue,
        signedMabaIds,
        pendingMabaIds,
      });
    } else {
      const signedWargaIds = serialized.pesertaWarga
        .filter((pw) => signedPairs.has(`${userId}:${pw.id}`))
        .map((pw) => pw.id);
      const pendingWargaIds = serialized.pesertaWarga
        .filter((pw) => !signedPairs.has(`${userId}:${pw.id}`))
        .map((pw) => pw.id);

      result.push({
        ...serialized,
        isOverdue,
        signedWargaIds,
        pendingWargaIds,
      });
    }
  }

  return result;
}
