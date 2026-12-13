import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { JadwalStatus, NotifikasiTipe, Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createNotificationSafe } from "../src/services/notifications.service";

let server: Server;
let baseUrl = "";
let adminToken = "";
let mabaToken = "";
let wargaToken = "";
let mabaId = 0;
let wargaId = 0;
let mingguId = 0;
let futureDate = "";
const createdSlotIds: number[] = [];
const createdUserIds: number[] = [];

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

  const passwordHash = await Bun.password.hash("password123", {
    algorithm: "bcrypt",
    cost: 4,
  });

  const kelompokA = await prisma.kelompokWarga.findFirstOrThrow();

  await prisma.user.deleteMany({
    where: {
      email: { in: ["test.maba29@mit.local", "test.warga29@mit.local"] },
    },
  });

  const [testMaba, testWarga] = await Promise.all([
    prisma.user.create({
      data: {
        nimNrp: "5025259929",
        nama: "Test Maba Notif 29",
        email: "test.maba29@mit.local",
        passwordHash,
        role: Role.MABA,
      },
    }),
    prisma.user.create({
      data: {
        nimNrp: "5025229929",
        nama: "Test Warga Notif 29",
        email: "test.warga29@mit.local",
        passwordHash,
        role: Role.WARGA,
        kelompokId: kelompokA.id,
      },
    }),
  ]);
  mabaId = testMaba.id;
  wargaId = testWarga.id;
  createdUserIds.push(mabaId, wargaId);

  [adminToken, mabaToken, wargaToken] = await Promise.all([
    login("admin@mit.local"),
    login("test.maba29@mit.local"),
    login("test.warga29@mit.local"),
  ]);

  const startIso = addDaysIso(75);
  const endIso = addDaysIso(81);
  futureDate = addDaysIso(77);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 81 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 81,
      tanggalMulai: new Date(`${startIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${endIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  mingguId = minggu.id;
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.notifikasi.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
  }
  if (createdSlotIds.length > 0) {
    await prisma.permintaanMit.deleteMany({
      where: { jadwalId: { in: createdSlotIds } },
    });
    await prisma.jadwalKetersediaan.deleteMany({
      where: { id: { in: createdSlotIds } },
    });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 81 } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Notifications In-App & Auto-Triggers API (#29)", () => {
  it("enforces auth, validates limit query, allows all roles, and prevents IDOR on mark read", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/notifications`);
    expect(noAuth.status).toBe(401);

    const asAdmin = await fetch(`${baseUrl}/api/v1/notifications?limit=10`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(200);

    const badLimit = await fetch(`${baseUrl}/api/v1/notifications?limit=abc`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(badLimit.status).toBe(400);

    const tooLargeLimit = await fetch(`${baseUrl}/api/v1/notifications?limit=200`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(tooLargeLimit.status).toBe(400);

    const notif = await prisma.notifikasi.create({
      data: {
        userId: wargaId,
        judul: "Test Notif",
        pesan: "Pesan test",
        tipe: NotifikasiTipe.REMINDER,
      },
    });

    // IDOR: Maba cannot mark Warga's notification as read -> 403
    const idorRead = await fetch(`${baseUrl}/api/v1/notifications/${notif.id}/read`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(idorRead.status).toBe(403);

    // Owner marks as read -> 200
    const ownerRead = await fetch(`${baseUrl}/api/v1/notifications/${notif.id}/read`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(ownerRead.status).toBe(200);
    expect((await ownerRead.json()).data.isRead).toBe(true);
  });

  it("auto-triggers REQUEST and CANCELLED notifications to warga", async () => {
    const slot = await prisma.jadwalKetersediaan.create({
      data: {
        wargaId,
        mingguId,
        tanggal: new Date(`${futureDate}T00:00:00.000Z`),
        jamMulai: "14:00",
        jamSelesai: "16:00",
        kuotaMaks: 3,
        status: JadwalStatus.OPEN,
      },
    });
    createdSlotIds.push(slot.id);

    // 1. Maba creates request -> Warga receives REQUEST notification
    const req1Res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ jadwalId: slot.id, catatanMaba: "Izin MIT" }),
    });
    expect(req1Res.status).toBe(201);
    const req1 = (await req1Res.json()).data;

    // 2. Maba cancels request -> Warga receives CANCELLED notification
    const cancel1Res = await fetch(`${baseUrl}/api/v1/maba/permintaan/${req1.id}/cancel`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ alasan: "Salah pilih slot" }),
    });
    expect(cancel1Res.status).toBe(200);

    const wargaNotifsRes = await fetch(`${baseUrl}/api/v1/notifications?limit=20`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(wargaNotifsRes.status).toBe(200);
    const wargaNotifs = (await wargaNotifsRes.json()).data;
    expect(wargaNotifs.unreadCount).toBe(2);
    expect(wargaNotifs.items.map((n: { tipe: string }) => n.tipe)).toContain("REQUEST");
    expect(wargaNotifs.items.map((n: { tipe: string }) => n.tipe)).toContain("CANCELLED");
  });

  it("auto-triggers REJECTED notification to maba", async () => {
    const slotId = createdSlotIds[0]!;

    // 3. Maba re-requests -> Warga rejects -> Maba receives REJECTED notification
    const req2Res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ jadwalId: slotId }),
    });
    expect(req2Res.status).toBe(201);
    const req2 = (await req2Res.json()).data;

    const rejectRes = await fetch(`${baseUrl}/api/v1/warga/permintaan/${req2.id}/reject`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({ alasan: "Penuh" }),
    });
    expect(rejectRes.status).toBe(200);
  });

  it("auto-triggers APPROVED and COMPLETED notifications to maba and supports read-all", async () => {
    const slotId = createdSlotIds[0]!;

    // 4. Maba re-requests -> Warga approves -> Warga completes -> Maba receives APPROVED & COMPLETED
    const req3Res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ jadwalId: slotId }),
    });
    expect(req3Res.status).toBe(201);
    const req3 = (await req3Res.json()).data;

    const approveRes = await fetch(`${baseUrl}/api/v1/warga/permintaan/${req3.id}/approve`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({
        waktuPertemuanFinal: `${futureDate}T08:00:00.000Z`,
        lokasiFinal: "Kantin Pusat",
      }),
    });
    expect(approveRes.status).toBe(200);

    const completeRes = await fetch(`${baseUrl}/api/v1/warga/permintaan/${req3.id}/complete`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({}),
    });
    expect(completeRes.status).toBe(200);

    const mabaNotifsRes = await fetch(`${baseUrl}/api/v1/notifications?limit=20`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(mabaNotifsRes.status).toBe(200);
    const mabaNotifs = (await mabaNotifsRes.json()).data;
    expect(mabaNotifs.unreadCount).toBe(3);
    const mabaTipes = mabaNotifs.items.map((n: { tipe: string }) => n.tipe);
    expect(mabaTipes).toContain("REJECTED");
    expect(mabaTipes).toContain("APPROVED");
    expect(mabaTipes).toContain("COMPLETED");

    // 5. Mark all read -> unreadCount drops to 0
    const readAllRes = await fetch(`${baseUrl}/api/v1/notifications/read-all`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(readAllRes.status).toBe(200);
    expect((await readAllRes.json()).data.updatedCount).toBe(3);

    const afterReadAll = await fetch(`${baseUrl}/api/v1/notifications`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect((await afterReadAll.json()).data.unreadCount).toBe(0);
  });

  it("streams real-time snapshot and created events over SSE", async () => {
    const controller = new AbortController();
    const res = await fetch(`${baseUrl}/api/v1/notifications/stream?limit=10`, {
      headers: {
        Authorization: `Bearer ${wargaToken}`,
        Accept: "text/event-stream",
      },
      signal: controller.signal,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    expect(res.headers.get("x-accel-buffering")).toBe("no");
    expect(res.body).not.toBeNull();

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const events: Array<{ type: string; unreadCount: number; item?: { judul: string } }> = [];

    async function readNextEvent() {
      while (true) {
        const idx = buffer.indexOf("\n\n");
        if (idx !== -1) {
          const block = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          const dataLine = block
            .split("\n")
            .find((line) => line.startsWith("data:"));
          if (dataLine) {
            return JSON.parse(dataLine.slice(5).trim()) as {
              type: string;
              unreadCount: number;
              item?: { judul: string };
            };
          }
          continue;
        }
        const { value, done } = await reader.read();
        if (done) throw new Error("Stream ended before receiving event");
        buffer += decoder.decode(value, { stream: true });
      }
    }

    try {
      const snapshot = await readNextEvent();
      events.push(snapshot);
      expect(snapshot.type).toBe("snapshot");

      await createNotificationSafe({
        userId: wargaId,
        judul: "SSE Realtime Test",
        pesan: "Notifikasi uji SSE langsung diterima.",
        tipe: NotifikasiTipe.REQUEST,
      });

      const created = await readNextEvent();
      events.push(created);
      expect(created.type).toBe("created");
      expect(created.item?.judul).toBe("SSE Realtime Test");
      expect(created.unreadCount).toBe(snapshot.unreadCount + 1);
    } finally {
      controller.abort();
      await reader.cancel().catch(() => {});
    }
  });
});
