import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { JadwalStatus, PermintaanStatus, Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let wargaToken = "";
let testMabaFreshToken = "";
let testMabaActiveToken = "";
let testMabaFreshId = 0;
let testMabaActiveId = 0;
let testMingguId = 0;
let previouslyActiveMingguIds: number[] = [];
const createdSlotIds: number[] = [];
const createdUserIds: number[] = [];

const SAMPLE_PNG =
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

  const passwordHash = await Bun.password.hash("password123", {
    algorithm: "bcrypt",
    cost: 4,
  });

  await prisma.user.deleteMany({
    where: {
      email: { in: ["test.maba18.fresh@mit.local", "test.maba18.active@mit.local"] },
    },
  });

  const [freshMaba, activeMaba] = await Promise.all([
    prisma.user.create({
      data: {
        nimNrp: "5025259918",
        nama: "Test Maba Fresh 18",
        email: "test.maba18.fresh@mit.local",
        passwordHash,
        role: Role.MABA,
      },
    }),
    prisma.user.create({
      data: {
        nimNrp: "5025259919",
        nama: "Test Maba Active 18",
        email: "test.maba18.active@mit.local",
        passwordHash,
        role: Role.MABA,
      },
    }),
  ]);
  testMabaFreshId = freshMaba.id;
  testMabaActiveId = activeMaba.id;
  createdUserIds.push(freshMaba.id, activeMaba.id);

  [adminToken, wargaToken, testMabaFreshToken, testMabaActiveToken] = await Promise.all([
    login("admin@mit.local"),
    login("andi.warga@mit.local"),
    login("test.maba18.fresh@mit.local"),
    login("test.maba18.active@mit.local"),
  ]);

  // Save currently active minggu IDs so we can restore after tests
  const currentActives = await prisma.mingguMit.findMany({
    where: { isActive: true },
    select: { id: true },
  });
  previouslyActiveMingguIds = currentActives.map((m) => m.id);

  await prisma.mingguMit.updateMany({ where: { isActive: true }, data: { isActive: false } });
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 80 } });

  const startIso = addDaysIso(65);
  const endIso = addDaysIso(71);
  const testMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 80,
      tanggalMulai: new Date(`${startIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${endIso}T00:00:00.000Z`),
      targetMinWarga: 2,
      isActive: true,
    },
  });
  testMingguId = testMinggu.id;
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
  if (createdUserIds.length > 0) {
    await prisma.permintaanMit.deleteMany({
      where: { mabaId: { in: createdUserIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 80 } });
  if (previouslyActiveMingguIds.length > 0) {
    await prisma.mingguMit.updateMany({
      where: { id: { in: previouslyActiveMingguIds } },
      data: { isActive: true },
    });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Maba Dashboard & Riwayat TTD API (#18)", () => {
  it("enforces auth, MABA role, and handles fresh Maba (0 TTD) with full komposisi list", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/maba/dashboard`);
    expect(noAuth.status).toBe(401);

    const asWarga = await fetch(`${baseUrl}/api/v1/maba/dashboard`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(asWarga.status).toBe(403);

    const asAdmin = await fetch(`${baseUrl}/api/v1/maba/riwayat-ttd`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(403);

    const freshRes = await fetch(`${baseUrl}/api/v1/maba/dashboard`, {
      headers: { Authorization: `Bearer ${testMabaFreshToken}` },
    });
    expect(freshRes.status).toBe(200);
    const freshData = (await freshRes.json()).data;

    expect(freshData.totalTtdSah).toBe(0);
    expect(freshData.mingguAktif).toBeTruthy();
    expect(freshData.mingguAktif.id).toBe(testMingguId);
    expect(freshData.mingguAktif.tercapai).toBe(0);
    expect(freshData.mingguAktif.target).toBe(2);
    expect(freshData.mingguAktif.memenuhi).toBe(false);
    expect(freshData.komposisi.length).toBeGreaterThanOrEqual(3);
    expect(freshData.komposisi.every((k: { tercapai: number }) => k.tercapai === 0)).toBe(true);

    const freshRiwayat = await fetch(`${baseUrl}/api/v1/maba/riwayat-ttd`, {
      headers: { Authorization: `Bearer ${testMabaFreshToken}` },
    });
    expect(freshRiwayat.status).toBe(200);
    expect((await freshRiwayat.json()).data).toEqual([]);
  });

  it("counts only COMPLETED meetings, preserves over-target counts, returns riwayat-ttd, and handles null active minggu", async () => {
    const [andi, siti, raka] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "siti.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } }),
    ]);

    const slotDate = new Date(`${addDaysIso(66)}T00:00:00.000Z`);
    const [slotAndi, slotSiti, slotRaka] = await Promise.all([
      prisma.jadwalKetersediaan.create({
        data: {
          wargaId: andi.id,
          mingguId: testMingguId,
          tanggal: slotDate,
          jamMulai: "10:00",
          jamSelesai: "11:00",
          kuotaMaks: 5,
          status: JadwalStatus.OPEN,
        },
      }),
      prisma.jadwalKetersediaan.create({
        data: {
          wargaId: siti.id,
          mingguId: testMingguId,
          tanggal: slotDate,
          jamMulai: "11:00",
          jamSelesai: "12:00",
          kuotaMaks: 5,
          status: JadwalStatus.OPEN,
        },
      }),
      prisma.jadwalKetersediaan.create({
        data: {
          wargaId: raka.id,
          mingguId: testMingguId,
          tanggal: slotDate,
          jamMulai: "13:00",
          jamSelesai: "14:00",
          kuotaMaks: 5,
          status: JadwalStatus.OPEN,
        },
      }),
    ]);
    createdSlotIds.push(slotAndi.id, slotSiti.id, slotRaka.id);

    const now = new Date();
    await prisma.permintaanMit.createMany({
      data: [
        // 3 COMPLETED across 3 kelompok (exceeds minggu target=2 -> tercapai=3, memenuhi=true)
        {
          jadwalId: slotAndi.id,
          mabaId: testMabaActiveId,
          wargaId: andi.id,
          mingguId: testMingguId,
          status: PermintaanStatus.COMPLETED,
          waktuPertemuanFinal: now,
          lokasiFinal: "Kantin A",
          ttdDigitalUrl: SAMPLE_PNG,
          completedAt: new Date(now.getTime() - 3000),
        },
        {
          jadwalId: slotSiti.id,
          mabaId: testMabaActiveId,
          wargaId: siti.id,
          mingguId: testMingguId,
          status: PermintaanStatus.COMPLETED,
          waktuPertemuanFinal: now,
          lokasiFinal: "Gazebo B",
          completedAt: new Date(now.getTime() - 2000),
        },
        {
          jadwalId: slotRaka.id,
          mabaId: testMabaActiveId,
          wargaId: raka.id,
          mingguId: testMingguId,
          status: PermintaanStatus.COMPLETED,
          waktuPertemuanFinal: now,
          lokasiFinal: "Perpus C",
          completedAt: new Date(now.getTime() - 1000),
        },
        // Non-COMPLETED records must NOT be counted
        {
          jadwalId: slotAndi.id,
          mabaId: testMabaFreshId,
          wargaId: andi.id,
          mingguId: testMingguId,
          status: PermintaanStatus.APPROVED,
        },
        {
          jadwalId: slotSiti.id,
          mabaId: testMabaFreshId,
          wargaId: siti.id,
          mingguId: testMingguId,
          status: PermintaanStatus.PENDING,
        },
      ],
    });

    // Fresh maba still has 0 TTD despite APPROVED & PENDING rows
    const freshCheck = await fetch(`${baseUrl}/api/v1/maba/dashboard`, {
      headers: { Authorization: `Bearer ${testMabaFreshToken}` },
    });
    expect((await freshCheck.json()).data.totalTtdSah).toBe(0);

    // Active maba has 3/2 (not clamped) across Kelompok A, B, C
    const activeRes = await fetch(`${baseUrl}/api/v1/maba/dashboard`, {
      headers: { Authorization: `Bearer ${testMabaActiveToken}` },
    });
    expect(activeRes.status).toBe(200);
    const activeData = (await activeRes.json()).data;
    expect(activeData.totalTtdSah).toBe(3);
    expect(activeData.mingguAktif.tercapai).toBe(3);
    expect(activeData.mingguAktif.target).toBe(2);
    expect(activeData.mingguAktif.memenuhi).toBe(true);

    const kelompokA = activeData.komposisi.find(
      (k: { namaKelompok: string }) => k.namaKelompok === "Kelompok A"
    );
    expect(kelompokA.tercapai).toBe(1);

    // GET /maba/riwayat-ttd
    const riwayatRes = await fetch(`${baseUrl}/api/v1/maba/riwayat-ttd`, {
      headers: { Authorization: `Bearer ${testMabaActiveToken}` },
    });
    expect(riwayatRes.status).toBe(200);
    const riwayat = (await riwayatRes.json()).data;
    expect(riwayat.length).toBe(3);
    expect(riwayat[0].warga.nama).toBe("Raka Pratama");
    expect(riwayat[0].nomorMinggu).toBe(80);
    expect(riwayat[2].ttdDigitalUrl).toBe(SAMPLE_PNG);

    // Edge case: no active minggu -> mingguAktif is null (no 500)
    await prisma.mingguMit.update({
      where: { id: testMingguId },
      data: { isActive: false },
    });
    const noActiveRes = await fetch(`${baseUrl}/api/v1/maba/dashboard`, {
      headers: { Authorization: `Bearer ${testMabaActiveToken}` },
    });
    expect(noActiveRes.status).toBe(200);
    const noActiveData = (await noActiveRes.json()).data;
    expect(noActiveData.mingguAktif).toBeNull();
    expect(noActiveData.totalTtdSah).toBe(3);
  });
});
