import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { JadwalStatus, PermintaanStatus } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let wargaToken = "";
let budiToken = "";
let citraToken = "";
let dimasToken = "";
let futureMingguId = 0;
let pastMingguId = 0;
let andiId = 0;
let sitiId = 0;
let rakaId = 0;
let budiId = 0;
let citraId = 0;
let dimasId = 0;
const createdSlotIds: number[] = [];

function addDaysIso(days: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function login(identifier: string, password = "password123") {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  return (await res.json()).data.accessToken as string;
}

beforeAll(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });

  adminToken = await login("admin@mit.local");
  wargaToken = await login("andi.warga@mit.local");
  budiToken = await login("budi.maba@mit.local");
  citraToken = await login("citra.maba@mit.local");
  dimasToken = await login("dimas.maba@mit.local");

  const startIso = addDaysIso(30);
  const endIso = addDaysIso(36);
  const pastStartIso = addDaysIso(-30);
  const pastEndIso = addDaysIso(-24);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [75, 76] } } });
  const futureMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 75,
      tanggalMulai: new Date(`${startIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${endIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  futureMingguId = futureMinggu.id;

  const pastMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 76,
      tanggalMulai: new Date(`${pastStartIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${pastEndIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  pastMingguId = pastMinggu.id;

  const [andi, siti, raka, budi, citra, dimas] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "siti.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "dimas.maba@mit.local" } }),
  ]);

  andiId = andi.id;
  sitiId = siti.id;
  rakaId = raka.id;
  budiId = budi.id;
  citraId = citra.id;
  dimasId = dimas.id;

  // Clean up any leftover permintaan for seeded test pairs in our test minggu or stale crashed runs
  await prisma.permintaanMit.deleteMany({
    where: {
      mabaId: { in: [budiId, citraId, dimasId] },
      wargaId: { in: [andiId, sitiId, rakaId] },
    },
  });
});

afterAll(async () => {
  if (createdSlotIds.length > 0) {
    await prisma.permintaanMit.deleteMany({
      where: { jadwalId: { in: createdSlotIds } },
    });
    await prisma.jadwalKetersediaan.deleteMany({
      where: { id: { in: createdSlotIds } },
    });
  }
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [75, 76] } } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Maba Permintaan MIT API (#13)", () => {
  it("enforces auth, MABA role, and query/body validation", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/maba/permintaan`);
    expect(noAuth.status).toBe(401);

    const asWarga = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(asWarga.status).toBe(403);

    const asAdmin = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(403);

    const badStatus = await fetch(`${baseUrl}/api/v1/maba/permintaan?status=INVALID`, {
      headers: { Authorization: `Bearer ${budiToken}` },
    });
    expect(badStatus.status).toBe(400);

    const badBody = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${budiToken}`,
      },
      body: JSON.stringify({ jadwalId: -1 }),
    });
    expect(badBody.status).toBe(422);
  });

  it("validates slot status, past date, quota, anti-duplication, re-request after cancel/reject, and race condition", async () => {
    const futureDate = addDaysIso(32);
    const pastDate = addDaysIso(-26);

    const [closedSlot, pastSlot, fullSlot, andiOpenSlot1, andiOpenSlot2, sitiOpenSlot] =
      await Promise.all([
        prisma.jadwalKetersediaan.create({
          data: {
            wargaId: andiId,
            mingguId: futureMingguId,
            tanggal: new Date(`${futureDate}T00:00:00.000Z`),
            jamMulai: "09:00",
            jamSelesai: "10:00",
            kuotaMaks: 2,
            status: JadwalStatus.CLOSED,
          },
        }),
        prisma.jadwalKetersediaan.create({
          data: {
            wargaId: andiId,
            mingguId: pastMingguId,
            tanggal: new Date(`${pastDate}T00:00:00.000Z`),
            jamMulai: "09:00",
            jamSelesai: "10:00",
            kuotaMaks: 2,
            status: JadwalStatus.OPEN,
          },
        }),
        prisma.jadwalKetersediaan.create({
          data: {
            wargaId: andiId,
            mingguId: futureMingguId,
            tanggal: new Date(`${futureDate}T00:00:00.000Z`),
            jamMulai: "10:00",
            jamSelesai: "11:00",
            kuotaMaks: 1,
            status: JadwalStatus.FULL,
          },
        }),
        prisma.jadwalKetersediaan.create({
          data: {
            wargaId: andiId,
            mingguId: futureMingguId,
            tanggal: new Date(`${futureDate}T00:00:00.000Z`),
            jamMulai: "13:00",
            jamSelesai: "15:00",
            kuotaMaks: 2,
            lokasiDefault: "Kantin Pusat",
            status: JadwalStatus.OPEN,
          },
        }),
        prisma.jadwalKetersediaan.create({
          data: {
            wargaId: andiId,
            mingguId: futureMingguId,
            tanggal: new Date(`${futureDate}T00:00:00.000Z`),
            jamMulai: "15:30",
            jamSelesai: "17:00",
            kuotaMaks: 2,
            lokasiDefault: "Gazebo",
            status: JadwalStatus.OPEN,
          },
        }),
        prisma.jadwalKetersediaan.create({
          data: {
            wargaId: sitiId,
            mingguId: futureMingguId,
            tanggal: new Date(`${futureDate}T00:00:00.000Z`),
            jamMulai: "13:00",
            jamSelesai: "15:00",
            kuotaMaks: 2,
            lokasiDefault: "Perpustakaan",
            status: JadwalStatus.OPEN,
          },
        }),
      ]);

    createdSlotIds.push(
      closedSlot.id,
      pastSlot.id,
      fullSlot.id,
      andiOpenSlot1.id,
      andiOpenSlot2.id,
      sitiOpenSlot.id
    );

    // Closed, past, and full slots must be rejected with 400
    for (const slotId of [closedSlot.id, pastSlot.id, fullSlot.id]) {
      const res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${budiToken}`,
        },
        body: JSON.stringify({ jadwalId: slotId }),
      });
      expect(res.status).toBe(400);
    }

    // Valid request succeeds with 201 and status PENDING
    const createRes = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${budiToken}`,
      },
      body: JSON.stringify({
        jadwalId: andiOpenSlot1.id,
        catatanMaba: "Halo kak, izin ikut MIT",
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;
    expect(created.status).toBe("PENDING");
    expect(created.catatanMaba).toBe("Halo kak, izin ikut MIT");
    expect(created.warga.id).toBe(andiId);

    // Anti-duplication: second request by same maba to same warga on another slot -> 409
    const dupRes = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${budiToken}`,
      },
      body: JSON.stringify({ jadwalId: andiOpenSlot2.id }),
    });
    expect(dupRes.status).toBe(409);

    // GET list with status filter
    const listPending = await fetch(
      `${baseUrl}/api/v1/maba/permintaan?status=PENDING&mingguId=${futureMingguId}`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(listPending.status).toBe(200);
    const pendingItems = (await listPending.json()).data;
    expect(pendingItems.some((item: { id: number }) => item.id === created.id)).toBe(true);

    // Cancel PENDING request -> 200
    const cancelPending = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${created.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${budiToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    expect(cancelPending.status).toBe(200);
    expect((await cancelPending.json()).data.status).toBe("CANCELLED");
  });

  it("allows re-request after CANCELLED/REJECTED and blocks concurrent duplicate race condition", async () => {
    const andiOpenSlot1Id = createdSlotIds[3]!;
    const andiOpenSlot2Id = createdSlotIds[4]!;
    const sitiOpenSlotId = createdSlotIds[5]!;

    // Re-requesting to same warga after CANCELLED is allowed -> 201
    const reReqAfterCancel = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${budiToken}`,
      },
      body: JSON.stringify({ jadwalId: andiOpenSlot2Id }),
    });
    expect(reReqAfterCancel.status).toBe(201);
    const reReq = (await reReqAfterCancel.json()).data;

    // Simulate REJECTED then re-request -> allowed
    await prisma.permintaanMit.update({
      where: { id: reReq.id },
      data: { status: PermintaanStatus.REJECTED, alasanTolakAtauBatal: "Penuh" },
    });

    const reReqAfterReject = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${budiToken}`,
      },
      body: JSON.stringify({ jadwalId: andiOpenSlot1Id }),
    });
    expect(reReqAfterReject.status).toBe(201);

    // Parallel race condition: Citra sends 2 simultaneous requests to Siti -> 1 succeeds (201), 1 gets 409
    const [race1, race2] = await Promise.all([
      fetch(`${baseUrl}/api/v1/maba/permintaan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${citraToken}`,
        },
        body: JSON.stringify({ jadwalId: sitiOpenSlotId }),
      }),
      fetch(`${baseUrl}/api/v1/maba/permintaan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${citraToken}`,
        },
        body: JSON.stringify({ jadwalId: sitiOpenSlotId }),
      }),
    ]);
    const raceStatuses = [race1.status, race2.status].sort((a, b) => a - b);
    expect(raceStatuses).toEqual([201, 409]);
  });

  it("enforces cancel rules for APPROVED (reason required, re-opens FULL slot, respects CLOSED, blocks past/COMPLETED, prevents IDOR)", async () => {
    const futureDate = addDaysIso(33);
    const futureMeeting = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const pastMeeting = new Date(Date.now() - 2 * 60 * 60 * 1000);

    const [rakaFullSlot, rakaClosedSlot] = await Promise.all([
      prisma.jadwalKetersediaan.create({
        data: {
          wargaId: rakaId,
          mingguId: futureMingguId,
          tanggal: new Date(`${futureDate}T00:00:00.000Z`),
          jamMulai: "10:00",
          jamSelesai: "11:00",
          kuotaMaks: 1,
          status: JadwalStatus.FULL,
        },
      }),
      prisma.jadwalKetersediaan.create({
        data: {
          wargaId: rakaId,
          mingguId: futureMingguId,
          tanggal: new Date(`${futureDate}T00:00:00.000Z`),
          jamMulai: "14:00",
          jamSelesai: "15:00",
          kuotaMaks: 1,
          status: JadwalStatus.CLOSED,
        },
      }),
    ]);

    createdSlotIds.push(rakaFullSlot.id, rakaClosedSlot.id);

    const [approvedFull, approvedClosed, pastApproved, completedReq] = await Promise.all([
      prisma.permintaanMit.create({
        data: {
          jadwalId: rakaFullSlot.id,
          mabaId: dimasId,
          wargaId: rakaId,
          mingguId: futureMingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: futureMeeting,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: rakaClosedSlot.id,
          mabaId: citraId,
          wargaId: rakaId,
          mingguId: futureMingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: futureMeeting,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: rakaFullSlot.id,
          mabaId: budiId,
          wargaId: rakaId,
          mingguId: futureMingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: pastMeeting,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: rakaFullSlot.id,
          mabaId: budiId,
          wargaId: rakaId,
          mingguId: futureMingguId,
          status: PermintaanStatus.COMPLETED,
          completedAt: pastMeeting,
        },
      }),
    ]);

    // IDOR: Budi cannot cancel Dimas's request -> 403
    const idorCancel = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${approvedFull.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${budiToken}`,
        },
        body: JSON.stringify({ alasan: "Bukan punya saya" }),
      }
    );
    expect(idorCancel.status).toBe(403);

    // Cancelling APPROVED without reason -> 422
    const noReason = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${approvedFull.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${dimasToken}`,
        },
        body: JSON.stringify({ alasan: "   " }),
      }
    );
    expect(noReason.status).toBe(422);

    // Cancelling past APPROVED -> 400
    const cancelPast = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${pastApproved.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${budiToken}`,
        },
        body: JSON.stringify({ alasan: "Telat" }),
      }
    );
    expect(cancelPast.status).toBe(400);

    // Cancelling COMPLETED -> 400
    const cancelCompleted = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${completedReq.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${budiToken}`,
        },
        body: JSON.stringify({ alasan: "Batal" }),
      }
    );
    expect(cancelCompleted.status).toBe(400);

    // Remove Budi's extra APPROVED/COMPLETED rows on rakaFullSlot so Dimas is the sole active row
    await prisma.permintaanMit.deleteMany({
      where: { id: { in: [pastApproved.id, completedReq.id] } },
    });

    // Cancelling APPROVED with reason re-opens FULL slot -> OPEN
    const cancelApproved = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${approvedFull.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${dimasToken}`,
        },
        body: JSON.stringify({ alasan: "Ada kuliah pengganti" }),
      }
    );
    expect(cancelApproved.status).toBe(200);
    const cancelData = (await cancelApproved.json()).data;
    expect(cancelData.status).toBe("CANCELLED");
    expect(cancelData.alasanTolakAtauBatal).toBe("Ada kuliah pengganti");

    const reopenedSlot = await prisma.jadwalKetersediaan.findUniqueOrThrow({
      where: { id: rakaFullSlot.id },
    });
    expect(reopenedSlot.status).toBe(JadwalStatus.OPEN);

    // Cancelling APPROVED on CLOSED slot keeps slot CLOSED
    const cancelClosed = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${approvedClosed.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${citraToken}`,
        },
        body: JSON.stringify({ alasan: "Sakit" }),
      }
    );
    expect(cancelClosed.status).toBe(200);
    const stillClosed = await prisma.jadwalKetersediaan.findUniqueOrThrow({
      where: { id: rakaClosedSlot.id },
    });
    expect(stillClosed.status).toBe(JadwalStatus.CLOSED);
  });
});
