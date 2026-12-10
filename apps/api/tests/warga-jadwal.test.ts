import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { PermintaanStatus } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let andiToken = "";
let sitiToken = "";
let mabaToken = "";
let futureMingguId = 0;
let futureDateInside = "";
let futureDateOutside = "";
let pastMingguId = 0;
let pastDateInside = "";
let andiId = 0;
let budiId = 0;
let citraId = 0;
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
  andiToken = await login("andi.warga@mit.local");
  sitiToken = await login("siti.warga@mit.local");
  mabaToken = await login("budi.maba@mit.local");

  const startIso = addDaysIso(10);
  const endIso = addDaysIso(16);
  futureDateInside = addDaysIso(12);
  futureDateOutside = addDaysIso(20);

  const pastStartIso = addDaysIso(-21);
  const pastEndIso = addDaysIso(-15);
  pastDateInside = addDaysIso(-18);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [71, 73] } } });
  const futureMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 71,
      tanggalMulai: new Date(`${startIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${endIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  futureMingguId = futureMinggu.id;

  const pastMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 73,
      tanggalMulai: new Date(`${pastStartIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${pastEndIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  pastMingguId = pastMinggu.id;

  const andi = await prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } });
  const budi = await prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } });
  const citra = await prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } });
  andiId = andi.id;
  budiId = budi.id;
  citraId = citra.id;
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
  await prisma.jadwalKetersediaan.deleteMany({
    where: { mingguId: { in: [futureMingguId, pastMingguId] } },
  });
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [71, 73] } } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Warga Jadwal Ketersediaan API (#9)", () => {
  it("enforces auth, WARGA role, and query parameter validation", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/warga/jadwal`);
    expect(noAuth.status).toBe(401);

    const asMaba = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(asMaba.status).toBe(403);

    const asAdmin = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(403);

    const badQuery = await fetch(`${baseUrl}/api/v1/warga/jadwal?mingguId=abc`, {
      headers: { Authorization: `Bearer ${andiToken}` },
    });
    expect(badQuery.status).toBe(400);
  });

  it("validates create constraints and creates a valid future slot", async () => {
    const outOfRange = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({
        mingguId: futureMingguId,
        tanggal: futureDateOutside,
        jamMulai: "14:00",
        jamSelesai: "16:00",
        kuotaMaks: 3,
      }),
    });
    expect(outOfRange.status).toBe(422);

    const badTime = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({
        mingguId: futureMingguId,
        tanggal: futureDateInside,
        jamMulai: "16:00",
        jamSelesai: "15:00",
        kuotaMaks: 3,
      }),
    });
    expect(badTime.status).toBe(422);

    const pastSlot = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({
        mingguId: pastMingguId,
        tanggal: pastDateInside,
        jamMulai: "14:00",
        jamSelesai: "16:00",
        kuotaMaks: 3,
      }),
    });
    expect(pastSlot.status).toBe(422);

    for (const badUrl of ["javascript:alert(1)", "http://maps.google.com/?q=1", "kantin pusat"]) {
      const badGmaps = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${andiToken}`,
        },
        body: JSON.stringify({
          mingguId: futureMingguId,
          tanggal: futureDateInside,
          jamMulai: "14:00",
          jamSelesai: "16:00",
          kuotaMaks: 3,
          gmapsUrlDefault: badUrl,
        }),
      });
      expect(badGmaps.status).toBe(422);
    }

    const createdRes = await fetch(`${baseUrl}/api/v1/warga/jadwal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({
        mingguId: futureMingguId,
        tanggal: futureDateInside,
        jamMulai: "15:00",
        jamSelesai: "17:00",
        kuotaMaks: 3,
        lokasiDefault: "Kantin Pusat",
        gmapsUrlDefault: "https://maps.google.com/?q=-7.282,112.794",
        catatanSlot: "Bawa buku MIT",
      }),
    });
    expect(createdRes.status).toBe(201);
    const created = (await createdRes.json()).data;
    createdSlotIds.push(created.id);

    expect(created.mingguId).toBe(futureMingguId);
    expect(created.tanggal).toBe(futureDateInside);
    expect(created.kuotaMaks).toBe(3);
    expect(created.terisi).toBe(0);
    expect(created.sisaKuota).toBe(3);
    expect(created.status).toBe("OPEN");

    const andiListRes = await fetch(
      `${baseUrl}/api/v1/warga/jadwal?mingguId=${futureMingguId}`,
      { headers: { Authorization: `Bearer ${andiToken}` } }
    );
    expect(andiListRes.status).toBe(200);
    const andiList = (await andiListRes.json()).data;
    expect(andiList.some((s: { id: number }) => s.id === created.id)).toBe(true);

    const sitiListRes = await fetch(
      `${baseUrl}/api/v1/warga/jadwal?mingguId=${futureMingguId}`,
      { headers: { Authorization: `Bearer ${sitiToken}` } }
    );
    expect(sitiListRes.status).toBe(200);
    expect((await sitiListRes.json()).data).toEqual([]);
  });

  it("handles IDOR, quota checks, status transitions, and safe deletion", async () => {
    const slotId = createdSlotIds[0]!;

    const idorPatch = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sitiToken}`,
      },
      body: JSON.stringify({ lokasiDefault: "Perpustakaan" }),
    });
    expect(idorPatch.status).toBe(403);

    const idorDelete = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${sitiToken}` },
    });
    expect(idorDelete.status).toBe(403);

    const reqBudi = await prisma.permintaanMit.create({
      data: {
        mabaId: budiId,
        wargaId: andiId,
        jadwalId: slotId,
        mingguId: futureMingguId,
        status: PermintaanStatus.APPROVED,
      },
    });
    const reqCitra = await prisma.permintaanMit.create({
      data: {
        mabaId: citraId,
        wargaId: andiId,
        jadwalId: slotId,
        mingguId: futureMingguId,
        status: PermintaanStatus.APPROVED,
      },
    });

    const listWithFilled = await fetch(
      `${baseUrl}/api/v1/warga/jadwal?mingguId=${futureMingguId}`,
      { headers: { Authorization: `Bearer ${andiToken}` } }
    );
    const slotInfo = (await listWithFilled.json()).data.find(
      (s: { id: number }) => s.id === slotId
    );
    expect(slotInfo.terisi).toBe(2);
    expect(slotInfo.sisaKuota).toBe(1);

    const shrinkTooSmall = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({ kuotaMaks: 1 }),
    });
    expect(shrinkTooSmall.status).toBe(400);

    const shrinkToFull = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({ kuotaMaks: 2 }),
    });
    expect(shrinkToFull.status).toBe(200);
    const fullData = (await shrinkToFull.json()).data;
    expect(fullData.status).toBe("FULL");
    expect(fullData.sisaKuota).toBe(0);

    const expandToOpen = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({ kuotaMaks: 4 }),
    });
    expect(expandToOpen.status).toBe(200);
    const reopenedData = (await expandToOpen.json()).data;
    expect(reopenedData.status).toBe("OPEN");
    expect(reopenedData.sisaKuota).toBe(2);

    const closeRes = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${andiToken}`,
      },
      body: JSON.stringify({ status: "CLOSED" }),
    });
    expect(closeRes.status).toBe(200);
    expect((await closeRes.json()).data.status).toBe("CLOSED");

    const delBlocked = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${andiToken}` },
    });
    expect(delBlocked.status).toBe(409);

    await prisma.permintaanMit.update({
      where: { id: reqBudi.id },
      data: { status: PermintaanStatus.COMPLETED },
    });
    await prisma.permintaanMit.delete({ where: { id: reqCitra.id } });

    const delBlockedCompleted = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${andiToken}` },
    });
    expect(delBlockedCompleted.status).toBe(409);

    await prisma.permintaanMit.update({
      where: { id: reqBudi.id },
      data: { status: PermintaanStatus.PENDING },
    });

    const delAllowed = await fetch(`${baseUrl}/api/v1/warga/jadwal/${slotId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${andiToken}` },
    });
    expect(delAllowed.status).toBe(200);

    const stillThere = await prisma.jadwalKetersediaan.findUnique({ where: { id: slotId } });
    expect(stillThere).toBeNull();
  });
});
