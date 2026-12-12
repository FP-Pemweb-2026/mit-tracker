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
let mingguId = 0;
let futureDate = "";
let andiId = 0;
let sitiId = 0;
let budiId = 0;
let citraId = 0;
let dimasId = 0;
const createdSlotIds: number[] = [];

const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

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

  const startIso = addDaysIso(55);
  const endIso = addDaysIso(61);
  futureDate = addDaysIso(57);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 79 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 79,
      tanggalMulai: new Date(`${startIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${endIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  mingguId = minggu.id;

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
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 79 } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Todo & Konfirmasi Selesai/Batal Warga API (#17)", () => {
  it("returns sorted APPROVED meetings on GET /todo including overdue items and enforces auth/role", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/todo`);
    expect(noAuth.status).toBe(401);

    const asAdmin = await fetch(`${baseUrl}/api/v1/todo`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(403);

    const slot = await prisma.jadwalKetersediaan.create({
      data: {
        wargaId: andiId,
        mingguId,
        tanggal: new Date(`${futureDate}T00:00:00.000Z`),
        jamMulai: "14:00",
        jamSelesai: "16:00",
        kuotaMaks: 3,
        status: JadwalStatus.OPEN,
      },
    });
    createdSlotIds.push(slot.id);

    const overdueTime = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const soonTime = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const laterTime = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);

    const [reqOverdue, reqSoon, reqLater, reqPending] = await Promise.all([
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: budiId,
          wargaId: andiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: overdueTime,
          lokasiFinal: "Kantin Lama",
          gmapsUrlFinal: "https://maps.google.com/?q=1",
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: citraId,
          wargaId: andiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: soonTime,
          lokasiFinal: "Kantin Pusat",
          gmapsUrlFinal: "https://maps.google.com/?q=2",
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: dimasId,
          wargaId: andiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: laterTime,
          lokasiFinal: "Gazebo",
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: budiId,
          wargaId: sitiId,
          mingguId,
          status: PermintaanStatus.PENDING,
        },
      }),
    ]);

    const wargaTodoRes = await fetch(`${baseUrl}/api/v1/todo`, {
      headers: { Authorization: `Bearer ${andiToken}` },
    });
    expect(wargaTodoRes.status).toBe(200);
    const wargaItems = (await wargaTodoRes.json()).data as Array<{
      id: number;
      isOverdue: boolean;
      warga: { kelompok: { namaKelompok: string } | null };
      maba: { nama: string };
    }>;

    const myIds = [reqOverdue.id, reqSoon.id, reqLater.id];
    const filtered = wargaItems.filter((item) => myIds.includes(item.id));
    expect(filtered.map((item) => item.id)).toEqual(myIds);
    expect(filtered[0]!.isOverdue).toBe(true);
    expect(filtered[1]!.isOverdue).toBe(false);
    expect(filtered[0]!.warga.kelompok?.namaKelompok).toBe("Kelompok A");
    expect(wargaItems.some((item) => item.id === reqPending.id)).toBe(false);

    const mabaTodoRes = await fetch(`${baseUrl}/api/v1/todo`, {
      headers: { Authorization: `Bearer ${budiToken}` },
    });
    expect(mabaTodoRes.status).toBe(200);
    const mabaItems = (await mabaTodoRes.json()).data as Array<{ id: number }>;
    expect(mabaItems.some((item) => item.id === reqOverdue.id)).toBe(true);
    expect(mabaItems.some((item) => item.id === reqPending.id)).toBe(false);
  });

  it("validates ttdDigitalUrl, enforces IDOR & ADMIN override, prevents double complete, and cancels with slot reopen", async () => {
    const futureMeeting = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const pastMeeting = new Date(Date.now() - 60 * 60 * 1000);

    const slot = await prisma.jadwalKetersediaan.create({
      data: {
        wargaId: sitiId,
        mingguId,
        tanggal: new Date(`${futureDate}T00:00:00.000Z`),
        jamMulai: "10:00",
        jamSelesai: "11:00",
        kuotaMaks: 1,
        status: JadwalStatus.FULL,
      },
    });
    createdSlotIds.push(slot.id);

    const [reqComplete, reqAdminComplete, reqCancel, reqPastCancel] = await Promise.all([
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: budiId,
          wargaId: sitiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: futureMeeting,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: citraId,
          wargaId: sitiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: futureMeeting,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: dimasId,
          wargaId: sitiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: futureMeeting,
        },
      }),
      prisma.permintaanMit.create({
        data: {
          jadwalId: slot.id,
          mabaId: budiId,
          wargaId: sitiId,
          mingguId,
          status: PermintaanStatus.APPROVED,
          waktuPertemuanFinal: pastMeeting,
        },
      }),
    ]);

    // IDOR: Andi cannot complete Siti's request -> 403
    const idorComplete = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqComplete.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    expect(idorComplete.status).toBe(403);

    // Invalid prefix -> 422
    const badPrefix = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqComplete.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({ ttdDigitalUrl: "data:image/jpeg;base64,AAAA" }),
      }
    );
    expect(badPrefix.status).toBe(422);

    // Oversized (> 500KB) -> 422
    const oversizedPayload = `data:image/png;base64,${Buffer.alloc(510 * 1024, 1).toString("base64")}`;
    const tooLarge = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqComplete.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({ ttdDigitalUrl: oversizedPayload }),
      }
    );
    expect(tooLarge.status).toBe(422);

    // Valid complete with PNG signature -> 200
    const completeOk = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqComplete.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({ ttdDigitalUrl: VALID_PNG_DATA_URL }),
      }
    );
    expect(completeOk.status).toBe(200);
    const completedData = (await completeOk.json()).data;
    expect(completedData.status).toBe("COMPLETED");
    expect(completedData.completedAt).toBeTruthy();
    expect(completedData.ttdDigitalUrl).toBe(VALID_PNG_DATA_URL);

    // Double complete -> 409
    const doubleComplete = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqComplete.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    expect(doubleComplete.status).toBe(409);

    // ADMIN override on /complete -> 200
    const adminComplete = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqAdminComplete.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    expect(adminComplete.status).toBe(200);
    expect((await adminComplete.json()).data.status).toBe("COMPLETED");

    // Warga cancel past meeting -> 400
    const cancelPast = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqPastCancel.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({ alasan: "Telat" }),
      }
    );
    expect(cancelPast.status).toBe(400);

    // Clean other active rows on slot so cancelling reqCancel drops filledCount below kuotaMaks=1 -> re-opens slot
    await prisma.permintaanMit.deleteMany({
      where: { id: { in: [reqComplete.id, reqAdminComplete.id, reqPastCancel.id] } },
    });

    const cancelOk = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${reqCancel.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sitiToken}`,
        },
        body: JSON.stringify({ alasan: "Berhalangan hadir" }),
      }
    );
    expect(cancelOk.status).toBe(200);
    const cancelledData = (await cancelOk.json()).data;
    expect(cancelledData.status).toBe("CANCELLED");
    expect(cancelledData.alasanTolakAtauBatal).toBe("Berhalangan hadir");

    const reopenedSlot = await prisma.jadwalKetersediaan.findUniqueOrThrow({
      where: { id: slot.id },
    });
    expect(reopenedSlot.status).toBe(JadwalStatus.OPEN);
  });
});
