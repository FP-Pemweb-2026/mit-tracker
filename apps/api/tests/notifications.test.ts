import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { NotifikasiTipe, Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createNotificationSafe } from "../src/services/notifications.service";

let server: Server;
let baseUrl = "";
let mabaToken = "";
let wargaToken = "";
let mabaId = 0;
let wargaId = 0;
let mingguId = 0;
let ketersediaanId = 0;
const createdUserIds: number[] = [];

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
        angkatan: 2022,
        kelompokId: kelompokA.id,
      },
    }),
  ]);
  mabaId = testMaba.id;
  wargaId = testWarga.id;
  createdUserIds.push(mabaId, wargaId);

  [mabaToken, wargaToken] = await Promise.all([
    login("test.maba29@mit.local"),
    login("test.warga29@mit.local"),
  ]);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 81 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 81,
      tanggalMulai: new Date("2027-03-01T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-03-07T00:00:00.000Z"),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  mingguId = minggu.id;

  const k = await prisma.ketersediaanMingguan.create({
    data: {
      ownerWargaId: wargaId,
      mingguId,
      updatedById: wargaId,
      isAvailable: true,
      wargaPeserta: {
        create: [{ wargaId, isFromKelompok: true }],
      },
    },
  });
  ketersediaanId = k.id;
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.notifikasi.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
  }
  if (mingguId) {
    await prisma.ttdPertemuan.deleteMany({ where: { mingguId } });
    await prisma.pertemuanMit.deleteMany({ where: { mingguId } });
    await prisma.ketersediaanMingguan.deleteMany({ where: { mingguId } });
    await prisma.mingguMit.deleteMany({ where: { id: mingguId } });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Notifications In-App, Auto-Triggers & SSE API (#29 + v2.1)", () => {
  it("auto-triggers REQUEST, CANCELLED, REJECTED, APPROVED, COMPLETED and supports read-all", async () => {
    const req1Res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({
        ketersediaanId,
        tanggalUsulan: "2027-03-02",
        jamMulaiUsulan: "16:00",
        jamSelesaiUsulan: "17:00",
      }),
    });
    expect(req1Res.status).toBe(201);
    const req1 = (await req1Res.json()).data;

    await fetch(`${baseUrl}/api/v1/maba/permintaan/${req1.id}/cancel`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ alasan: "Berhalangan" }),
    });

    const wargaNotifsRes = await fetch(`${baseUrl}/api/v1/notifications?limit=20`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    const wargaNotifs = (await wargaNotifsRes.json()).data;
    expect(wargaNotifs.unreadCount).toBe(2);
    expect(wargaNotifs.items.map((n: { tipe: string }) => n.tipe)).toEqual(
      expect.arrayContaining(["REQUEST", "CANCELLED"])
    );

    // Prevent IDOR
    const idorRes = await fetch(
      `${baseUrl}/api/v1/notifications/${wargaNotifs.items[0].id}/read`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${mabaToken}` },
      }
    );
    expect(idorRes.status).toBe(403);

    // Reject & Approve+Complete -> Maba receives REJECTED, APPROVED, COMPLETED
    const req2 = (
      await (
        await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${mabaToken}`,
          },
          body: JSON.stringify({
            ketersediaanId,
            tanggalUsulan: "2027-03-03",
            jamMulaiUsulan: "16:00",
            jamSelesaiUsulan: "17:00",
          }),
        })
      ).json()
    ).data;

    await fetch(`${baseUrl}/api/v1/warga/permintaan/${req2.id}/reject`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({ alasan: "Bentrok" }),
    });

    const req3 = (
      await (
        await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${mabaToken}`,
          },
          body: JSON.stringify({
            ketersediaanId,
            tanggalUsulan: "2027-03-04",
            jamMulaiUsulan: "16:00",
            jamSelesaiUsulan: "17:00",
          }),
        })
      ).json()
    ).data;

    await fetch(`${baseUrl}/api/v1/warga/permintaan/${req3.id}/approve`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({
        waktuPertemuanFinal: "2027-03-04T09:00:00.000Z",
        lokasiFinal: "Kantin ITS",
      }),
    });

    await fetch(`${baseUrl}/api/v1/warga/permintaan/${req3.id}/complete`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({}),
    });

    const mabaNotifsRes = await fetch(`${baseUrl}/api/v1/notifications?limit=20`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    const mabaNotifs = (await mabaNotifsRes.json()).data;
    expect(mabaNotifs.unreadCount).toBe(3);
    const tipes = mabaNotifs.items.map((n: { tipe: string }) => n.tipe);
    expect(tipes).toEqual(expect.arrayContaining(["REJECTED", "APPROVED", "COMPLETED"]));

    const readAllRes = await fetch(`${baseUrl}/api/v1/notifications/read-all`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(readAllRes.status).toBe(200);
    expect((await readAllRes.json()).data.updatedCount).toBe(3);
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

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    async function readNextEvent() {
      while (true) {
        const idx = buffer.indexOf("\n\n");
        if (idx !== -1) {
          const block = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          const dataLine = block.split("\n").find((line) => line.startsWith("data:"));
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
        if (done) throw new Error("Stream ended");
        buffer += decoder.decode(value, { stream: true });
      }
    }

    try {
      const snapshot = await readNextEvent();
      expect(snapshot.type).toBe("snapshot");

      await createNotificationSafe({
        userId: wargaId,
        judul: "SSE Realtime Test",
        pesan: "Notifikasi uji SSE langsung diterima.",
        tipe: NotifikasiTipe.REQUEST,
      });

      const created = await readNextEvent();
      expect(created.type).toBe("created");
      expect(created.item?.judul).toBe("SSE Realtime Test");
      expect(created.unreadCount).toBe(snapshot.unreadCount + 1);
    } finally {
      controller.abort();
      await reader.cancel().catch(() => {});
    }
  });
});
