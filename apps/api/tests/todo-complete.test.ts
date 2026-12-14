import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

const TINY_PNG_BASE64 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

let server: Server;
let baseUrl = "";
let maba1Token = "";
let wargaAToken = "";
let wargaBToken = "";
let mingguId = 0;
let ketersediaanId = 0;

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

  [maba1Token, wargaAToken, wargaBToken] = await Promise.all([
    login("budi.maba@mit.local"),
    login("andi.warga@mit.local"),
    login("dewi.warga@mit.local"),
  ]);

  await prisma.user.updateMany({
    where: { email: { in: ["andi.warga@mit.local", "dewi.warga@mit.local"] } },
    data: { savedTtdUrl: null },
  });

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 75 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 75,
      tanggalMulai: new Date("2027-02-01T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-02-07T00:00:00.000Z"),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  mingguId = minggu.id;

  const [andi, dewi, kelompokA] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "dewi.warga@mit.local" } }),
    prisma.kelompokWarga.findUniqueOrThrow({ where: { namaKelompok: "Kelompok A" } }),
  ]);

  const k = await prisma.ketersediaanMingguan.create({
    data: {
      kelompokId: kelompokA.id,
      mingguId,
      updatedById: andi.id,
      isAvailable: true,
      wargaPeserta: {
        create: [
          { wargaId: andi.id, isFromKelompok: true },
          { wargaId: dewi.id, isFromKelompok: true },
        ],
      },
    },
  });
  ketersediaanId = k.id;
});

afterAll(async () => {
  await prisma.user.updateMany({
    where: { email: { in: ["andi.warga@mit.local", "dewi.warga@mit.local"] } },
    data: { savedTtdUrl: null },
  });
  if (mingguId) {
    await prisma.ttdPertemuan.deleteMany({ where: { mingguId } });
    await prisma.pertemuanMit.deleteMany({ where: { mingguId } });
    await prisma.ketersediaanMingguan.deleteMany({ where: { mingguId } });
    await prisma.mingguMit.deleteMany({ where: { id: mingguId } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("To-Do & Auto-Save Digital Signature API (v2.1)", () => {
  it("lists APPROVED meetings on To-Do, auto-saves TTD on first sign, reuses saved TTD, and completes only when all warga sign", async () => {
    const [budi, citra, andi, dewi] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "dewi.warga@mit.local" } }),
    ]);

    // 1. Maba creates request (Budi + Citra) -> Warga ACC (Andi + Dewi)
    const reqRes = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${maba1Token}`,
      },
      body: JSON.stringify({
        ketersediaanId,
        tanggalUsulan: "2027-02-03",
        jamMulaiUsulan: "16:00",
        jamSelesaiUsulan: "17:00",
        mabaIds: [citra.id],
      }),
    });
    const pertemuan = (await reqRes.json()).data;

    await fetch(`${baseUrl}/api/v1/warga/permintaan/${pertemuan.id}/approve`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaAToken}`,
      },
      body: JSON.stringify({
        waktuPertemuanFinal: "2027-02-03T09:00:00.000Z",
        lokasiFinal: "Perpus ITS",
        wargaIds: [andi.id, dewi.id],
      }),
    });

    // Both Budi and Dewi see it in /todo
    const dewiTodoRes = await fetch(`${baseUrl}/api/v1/todo`, {
      headers: { Authorization: `Bearer ${wargaBToken}` },
    });
    const dewiTodo = (await dewiTodoRes.json()).data;
    expect(dewiTodo.some((t: { id: number }) => t.id === pertemuan.id)).toBe(true);

    // 2. Andi signs only Budi first -> auto-saves savedTtdUrl, meeting remains APPROVED
    const signBudiRes = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${pertemuan.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaAToken}`,
        },
        body: JSON.stringify({
          mabaIds: [budi.id],
          ttdDigitalUrl: TINY_PNG_BASE64,
        }),
      }
    );
    expect(signBudiRes.status).toBe(200);
    const signBudi = (await signBudiRes.json()).data;
    expect(signBudi.signedCount).toBe(1);
    expect(signBudi.savedTtdUrl).toBe(TINY_PNG_BASE64);
    expect(signBudi.status).toBe("APPROVED");

    // 3. Andi signs Citra using saved TTD (1-click reuse!) -> Andi's To-Do clears, Dewi still pending
    const signCitraRes = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${pertemuan.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaAToken}`,
        },
        body: JSON.stringify({
          mabaIds: [citra.id],
          useSavedSignature: true,
        }),
      }
    );
    expect(signCitraRes.status).toBe(200);
    expect((await signCitraRes.json()).data.status).toBe("APPROVED");

    const andiTodoAfter = await fetch(`${baseUrl}/api/v1/todo`, {
      headers: { Authorization: `Bearer ${wargaAToken}` },
    });
    expect(
      (await andiTodoAfter.json()).data.some((t: { id: number }) => t.id === pertemuan.id)
    ).toBe(false);

    // 4. Dewi signs both Budi + Citra -> entire PertemuanMit flips to COMPLETED!
    const dewiSignRes = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${pertemuan.id}/complete`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaBToken}`,
        },
        body: JSON.stringify({
          ttdDigitalUrl: TINY_PNG_BASE64,
        }),
      }
    );
    expect(dewiSignRes.status).toBe(200);
    const dewiSigned = (await dewiSignRes.json()).data;
    expect(dewiSigned.signedCount).toBe(2);
    expect(dewiSigned.status).toBe("COMPLETED");
  });
});
