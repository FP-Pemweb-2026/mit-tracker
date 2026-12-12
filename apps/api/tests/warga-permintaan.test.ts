import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { JadwalStatus, PermintaanStatus } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let andiToken = "";
let sitiToken = "";
let budiToken = "";
let mingguAId = 0;
let mingguBId = 0;
let dateInMingguA = "";
let dateInMingguB = "";
let andiId = 0;
let sitiId = 0;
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

  [adminToken, andiToken, sitiToken, budiToken] = await Promise.all([
    login("admin@mit.local"),
    login("andi.warga@mit.local"),
    login("siti.warga@mit.local"),
    login("budi.maba@mit.local"),
  ]);

  const startA = addDaysIso(40);
  const endA = addDaysIso(46);
  dateInMingguA = addDaysIso(42);

  const startB = addDaysIso(47);
  const endB = addDaysIso(53);
  dateInMingguB = addDaysIso(49);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [77, 78] } } });
  const [mingguA, mingguB] = await Promise.all([
    prisma.mingguMit.create({
      data: {
        nomorMinggu: 77,
        tanggalMulai: new Date(`${startA}T00:00:00.000Z`),
        tanggalSelesai: new Date(`${endA}T00:00:00.000Z`),
        targetMinWarga: 8,
        isActive: false,
      },
    }),
    prisma.mingguMit.create({
      data: {
        nomorMinggu: 78,
        tanggalMulai: new Date(`${startB}T00:00:00.000Z`),
        tanggalSelesai: new Date(`${endB}T00:00:00.000Z`),
        targetMinWarga: 8,
        isActive: false,
      },
    }),
  ]);
  mingguAId = mingguA.id;
  mingguBId = mingguB.id;

  const [andi, siti, budi, citra, dimas] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "siti.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "dimas.maba@mit.local" } }),
  ]);

  andiId = andi.id;
  sitiId = siti.id;
  budiId = budi.id;
  citraId = citra.id;
  dimasId = dimas.id;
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
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [77, 78] } } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Warga Review Permintaan MIT API (#14)", () => {
  it("enforces auth, WARGA role, and query/body validation", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/warga/permintaan`);
    expect(noAuth.status).toBe(401);

    const asMaba = await fetch(`${baseUrl}/api/v1/warga/permintaan`, {
      headers: { Authorization: `Bearer ${budiToken}` },
    });
    expect(asMaba.status).toBe(403);

    const asAdmin = await fetch(`${baseUrl}/api/v1/warga/permintaan`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(403);

    const badStatus = await fetch(`${baseUrl}/api/v1/warga/permintaan?status=UNKNOWN`, {
      headers: { Authorization: `Bearer ${andiToken}` },
    });
    expect(badStatus.status).toBe(400);
  });

  it("lists requests, validates approve/reject payloads, checks IDOR, syncs mingguId, and auto-marks slot FULL", async () => {
    const slot = await prisma.jadwalKetersediaan.create({
      data: {
        wargaId: andiId,
        mingguId: mingguAId,
        tanggal: new Date(`${dateInMingguA}T00:00:00.000Z`),
        jamMulai: "14:00",
        jamSelesai: "16:00",
        kuotaMaks: 2,
        lokasiDefault: "Kantin Pusat",
        status: JadwalStatus.OPEN,
      },
    });
    createdSlotIds.push(slot.id);

    const [reqBudi, reqCitra, reqDimas] = await Promise.all([
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: budiId,
          wargaId: andiId,
          mingguId: mingguAId,
          status: PermintaanStatus.PENDING,
          catatanMaba: "Mohon ACC kak",
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: citraId,
          wargaId: andiId,
          mingguId: mingguAId,
          status: PermintaanStatus.PENDING,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: dimasId,
          wargaId: andiId,
          mingguId: mingguAId,
          status: PermintaanStatus.PENDING,
        },
      }),
    ]);

    // GET /warga/permintaan?status=PENDING&mingguId=...
    const listRes = await fetch(
      `${baseUrl}/api/v1/warga/permintaan?status=PENDING&mingguId=${mingguAId}`,
      { headers: { Authorization: `Bearer ${andiToken}` } }
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()).data;
    expect(listData.length).toBe(3);
    expect(listData[0].maba.nimNrp).toBeTruthy();

    // IDOR: Siti cannot approve or reject Andi's request -> 403
    const idorApprove = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqBudi.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T08:00:00.000Z`,
          lokasiFinal: "Kantin",
        }),
      }
    );
    expect(idorApprove.status).toBe(403);

    // Invalid gmapsUrlFinal (non-https) -> 422
    const badUrl = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqBudi.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T08:00:00.000Z`,
          lokasiFinal: "Kantin Pusat",
          gmapsUrlFinal: "http://maps.google.com/?q=1",
        }),
      }
    );
    expect(badUrl.status).toBe(422);

    // Missing lokasiFinal -> 422
    const emptyLoc = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqBudi.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T08:00:00.000Z`,
          lokasiFinal: "   ",
        }),
      }
    );
    expect(emptyLoc.status).toBe(422);

    // Approve reqBudi with waktuPertemuanFinal shifted into Minggu B -> mingguId syncs to mingguBId
    const approveBudi = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqBudi.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguB}T08:00:00.000Z`,
          lokasiFinal: "Kantin Pusat Meja 4",
          gmapsUrlFinal: "https://maps.google.com/?q=-7.282,112.794",
          catatanWarga: "On time ya",
        }),
      }
    );
    expect(approveBudi.status).toBe(200);
    const approvedBudi = (await approveBudi.json()).data;
    expect(approvedBudi.status).toBe("APPROVED");
    expect(approvedBudi.mingguId).toBe(mingguBId);
    expect(approvedBudi.lokasiFinal).toBe("Kantin Pusat Meja 4");
    expect(approvedBudi.approvedAt).toBeTruthy();

    // Reject reqDimas without alasan -> 422, with alasan -> 200
    const badReject = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqDimas.id}/reject`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({ alasan: "" }),
      }
    );
    expect(badReject.status).toBe(422);

    const rejectDimas = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqDimas.id}/reject`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({ alasan: "Jadwal bentrok mendadak" }),
      }
    );
    expect(rejectDimas.status).toBe(200);
    const rejectedData = (await rejectDimas.json()).data;
    expect(rejectedData.status).toBe("REJECTED");
    expect(rejectedData.alasanTolakAtauBatal).toBe("Jadwal bentrok mendadak");

    // Approve reqCitra (2nd of kuotaMaks=2) -> slot automatically becomes FULL
    const approveCitra = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqCitra.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T08:00:00.000Z`,
          lokasiFinal: "Kantin Pusat Meja 4",
        }),
      }
    );
    expect(approveCitra.status).toBe(200);
    const slotAfter = await prisma.jadwalKetersediaan.findUniqueOrThrow({
      where: { id: slot.id },
    });
    expect(slotAfter.status).toBe(JadwalStatus.FULL);
  });

  it("prevents overbooking race condition on last quota and rejects approving CANCELLED request (409)", async () => {
    const slot = await prisma.jadwalKetersediaan.create({
      data: {
        wargaId: sitiId,
        mingguId: mingguAId,
        tanggal: new Date(`${dateInMingguA}T00:00:00.000Z`),
        jamMulai: "10:00",
        jamSelesai: "11:00",
        kuotaMaks: 1,
        status: JadwalStatus.OPEN,
      },
    });
    createdSlotIds.push(slot.id);

    const [req1, req2, cancelledReq] = await Promise.all([
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: budiId,
          wargaId: sitiId,
          mingguId: mingguAId,
          status: PermintaanStatus.PENDING,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: citraId,
          wargaId: sitiId,
          mingguId: mingguAId,
          status: PermintaanStatus.PENDING,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: dimasId,
          wargaId: sitiId,
          mingguId: mingguAId,
          status: PermintaanStatus.CANCELLED,
        },
      }),
    ]);

    // Approving already CANCELLED request -> 409
    const approveCancelled = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${cancelledReq.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T03:00:00.000Z`,
          lokasiFinal: "Gazebo",
        }),
      }
    );
    expect(approveCancelled.status).toBe(409);

    // Race condition: simultaneous ACC on 2 PENDING requests when remaining quota is 1 -> [200, 409]
    const [race1, race2] = await Promise.all([
      fetch(`${baseUrl}/api/v1/warga/permintaan/${req1.id}/approve`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T03:00:00.000Z`,
          lokasiFinal: "Gazebo",
        }),
      }),
      fetch(`${baseUrl}/api/v1/warga/permintaan/${req2.id}/approve`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: `${dateInMingguA}T03:00:00.000Z`,
          lokasiFinal: "Gazebo",
        }),
      }),
    ]);

    const statuses = [race1.status, race2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const slotAfter = await prisma.jadwalKetersediaan.findUniqueOrThrow({
      where: { id: slot.id },
    });
    expect(slotAfter.status).toBe(JadwalStatus.FULL);
  });
});
