import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { PermintaanStatus, Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let mabaToken = "";
let mabaId = 0;
let warga2022Id = 0;
let warga2023Id = 0;
let warga2024Id = 0;
let mingguTestId = 0;
let ketersediaanId = 0;
let pertemuanId = 0;
let origMinggu1Active = true;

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

  const passwordHash = await Bun.password.hash("password123", { algorithm: "bcrypt", cost: 4 });
  await prisma.user.deleteMany({ where: { email: "test.dash.maba@mit.local" } });

  const testMaba = await prisma.user.create({
    data: {
      nimNrp: "5025259976",
      nama: "Test Maba Dashboard",
      email: "test.dash.maba@mit.local",
      passwordHash,
      role: Role.MABA,
    },
  });
  mabaId = testMaba.id;
  mabaToken = await login("test.dash.maba@mit.local");

  const [w22, w23, w24, m1] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "dewi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "fajar.warga@mit.local" } }),
    prisma.mingguMit.findUniqueOrThrow({ where: { nomorMinggu: 1 } }),
  ]);
  warga2022Id = w22.id;
  warga2023Id = w23.id;
  warga2024Id = w24.id;
  origMinggu1Active = m1.isActive;

  await prisma.mingguMit.updateMany({ data: { isActive: false } });
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 76 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 76,
      tanggalMulai: new Date("2027-02-08T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-02-14T00:00:00.000Z"),
      targetMinWarga: 2,
      isActive: true,
    },
  });
  mingguTestId = minggu.id;

  const k = await prisma.ketersediaanMingguan.create({
    data: {
      ownerWargaId: warga2022Id,
      mingguId: mingguTestId,
      updatedById: warga2022Id,
      isAvailable: true,
    },
  });
  ketersediaanId = k.id;

  const p = await prisma.pertemuanMit.create({
    data: {
      ketersediaanId,
      mingguId: mingguTestId,
      diajukanOlehId: mabaId,
      tanggalUsulan: new Date("2027-02-10T00:00:00.000Z"),
      jamMulaiUsulan: "16:00",
      jamSelesaiUsulan: "17:00",
      status: PermintaanStatus.COMPLETED,
      waktuPertemuanFinal: new Date("2027-02-10T09:00:00.000Z"),
      lokasiFinal: "Kantin ITS",
      completedAt: new Date(),
    },
  });
  pertemuanId = p.id;

  await prisma.ttdPertemuan.createMany({
    data: [
      { pertemuanId, mabaId, wargaId: warga2022Id, mingguId: mingguTestId },
      { pertemuanId, mabaId, wargaId: warga2023Id, mingguId: mingguTestId },
      { pertemuanId, mabaId, wargaId: warga2024Id, mingguId: mingguTestId },
    ],
  });
});

afterAll(async () => {
  await prisma.ttdPertemuan.deleteMany({ where: { mabaId } });
  if (pertemuanId) await prisma.pertemuanMit.deleteMany({ where: { id: pertemuanId } });
  if (ketersediaanId) await prisma.ketersediaanMingguan.deleteMany({ where: { id: ketersediaanId } });
  if (mingguTestId) await prisma.mingguMit.deleteMany({ where: { id: mingguTestId } });
  await prisma.mingguMit.updateMany({
    where: { nomorMinggu: 1 },
    data: { isActive: origMinggu1Active },
  });
  if (mabaId) await prisma.user.deleteMany({ where: { id: mabaId } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Maba Dashboard & Threshold Angkatan API (v2.1)", () => {
  it("calculates totalTtdSah, active week progress, per-angkatan threshold tracker, and riwayat-ttd", async () => {
    const dashRes = await fetch(`${baseUrl}/api/v1/maba/dashboard`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(dashRes.status).toBe(200);
    const dash = (await dashRes.json()).data;

    expect(dash.totalTtdSah).toBe(3);
    expect(dash.mingguAktif.tercapai).toBe(3);
    expect(dash.mingguAktif.memenuhi).toBe(true);

    const a2022 = dash.thresholdAngkatan.find((t: { angkatan: number }) => t.angkatan === 2022);
    const a2023 = dash.thresholdAngkatan.find((t: { angkatan: number }) => t.angkatan === 2023);
    const a2024 = dash.thresholdAngkatan.find((t: { angkatan: number }) => t.angkatan === 2024);
    expect(a2022?.tercapai).toBe(1);
    expect(a2023?.tercapai).toBe(1);
    expect(a2024?.tercapai).toBe(1);

    const riwayatRes = await fetch(`${baseUrl}/api/v1/maba/riwayat-ttd`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(riwayatRes.status).toBe(200);
    const riwayat = (await riwayatRes.json()).data;
    expect(riwayat.length).toBe(3);
    expect(riwayat[0].warga.angkatan).toBeNumber();
  });
});
