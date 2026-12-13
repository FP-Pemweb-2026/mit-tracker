import { PermintaanStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { formatIsoDate } from "../routes/minggu.routes";

export async function listUserTodo(userId: number, role: Role) {
  const where =
    role === Role.MABA
      ? { mabaId: userId, status: PermintaanStatus.APPROVED }
      : { wargaId: userId, status: PermintaanStatus.APPROVED };

  const rows = await prisma.permintaanMit.findMany({
    where,
    include: {
      warga: {
        select: {
          id: true,
          nama: true,
          nimNrp: true,
          noKontak: true,
          kelompok: {
            select: {
              id: true,
              namaKelompok: true,
            },
          },
        },
      },
      maba: {
        select: {
          id: true,
          nama: true,
          nimNrp: true,
          noKontak: true,
        },
      },
      jadwal: {
        select: {
          id: true,
          tanggal: true,
          jamMulai: true,
          jamSelesai: true,
        },
      },
      minggu: {
        select: {
          id: true,
          nomorMinggu: true,
        },
      },
    },
    orderBy: [{ waktuPertemuanFinal: "asc" }, { id: "asc" }],
  });

  const nowMs = Date.now();

  return rows.map((row) => {
    const isOverdue =
      row.waktuPertemuanFinal !== null && row.waktuPertemuanFinal.getTime() < nowMs;

    return {
      id: row.id,
      jadwalId: row.jadwalId,
      mingguId: row.mingguId,
      status: row.status,
      waktuPertemuanFinal: row.waktuPertemuanFinal,
      lokasiFinal: row.lokasiFinal,
      gmapsUrlFinal: row.gmapsUrlFinal,
      catatanWarga: row.catatanWarga,
      catatanMaba: row.catatanMaba,
      approvedAt: row.approvedAt,
      isOverdue,
      warga: row.warga,
      maba: row.maba,
      jadwal: {
        ...row.jadwal,
        tanggal: formatIsoDate(row.jadwal.tanggal),
      },
      minggu: row.minggu,
    };
  });
}
