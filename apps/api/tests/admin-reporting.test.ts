import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { PermintaanStatus, Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let mabaId = 0;
let wargaId = 0;
let mingguId = 0;
let ketersediaanId = 0;
let pertemuanId = 0;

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
  const passwordHash = await Bun.password.hash("password123", { algorithm: "bcrypt", cost: 4 });
  await prisma.user.deleteMany({ where: { email: "test.rep.maba@mit.local" } });

  const [maba, warga] = await Promise.all([
    prisma.user.create({
      data: {
        nimNrp: "5025259977",
        nama: "Test Maba Reporting",
        email: "test.rep.maba@mit.local",
        passwordHash,
        role: Role.MABA,
      },
    }),
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
  ]);
  mabaId = maba.id;
  wargaId = warga.id;

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 77 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 77,
      tanggalMulai: new Date("2027-02-15T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-02-21T00:00:00.000Z"),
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

  const p = await prisma.pertemuanMit.create({
    data: {
      ketersediaanId,
      mingguId,
      diajukanOlehId: mabaId,
      tanggalUsulan: new Date("2027-02-16T00:00:00.000Z"),
      jamMulaiUsulan: "16:00",
      jamSelesaiUsulan: "17:00",
      status: PermintaanStatus.COMPLETED,
      waktuPertemuanFinal: new Date("2027-02-16T09:00:00.000Z"),
      lokasiFinal: "Kantin ITS",
      completedAt: new Date(),
      pesertaMaba: { create: [{ mabaId, isPengaju: true }] },
      pesertaWarga: { create: [{ wargaId, isFromKelompok: true }] },
    },
  });
  pertemuanId = p.id;

  await prisma.ttdPertemuan.create({
    data: { pertemuanId, mabaId, wargaId, mingguId },
  });
});

afterAll(async () => {
  await prisma.ttdPertemuan.deleteMany({ where: { mabaId } });
  if (pertemuanId) await prisma.pertemuanMit.deleteMany({ where: { id: pertemuanId } });
  if (ketersediaanId) await prisma.ketersediaanMingguan.deleteMany({ where: { id: ketersediaanId } });
  if (mingguId) await prisma.mingguMit.deleteMany({ where: { id: mingguId } });
  if (mabaId) await prisma.user.deleteMany({ where: { id: mabaId } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Admin Monitoring Warga & Reporting Maba API (v2.1)", () => {
  it("returns warga monitoring with angkatan filter and maba reporting with thresholdAngkatan breakdown", async () => {
    const monRes = await fetch(
      `${baseUrl}/api/v1/admin/monitoring/warga?mingguId=${mingguId}&angkatan=2022`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    expect(monRes.status).toBe(200);
    const monData = (await monRes.json()).data;
    const andi = monData.items.find((i: { wargaId: number }) => i.wargaId === wargaId);
    expect(andi).toBeTruthy();
    expect(andi.statusMinggu).toBe("OPEN");
    expect(andi.totalSelesai).toBe(1);

    const repRes = await fetch(
      `${baseUrl}/api/v1/admin/reporting/maba?mingguId=${mingguId}&search=5025259977`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    expect(repRes.status).toBe(200);
    const repData = (await repRes.json()).data;
    expect(repData.items.length).toBe(1);
    expect(repData.items[0].totalTtdSah).toBe(1);
    expect(repData.items[0].memenuhiThreshold).toBe(false);

    const detailRes = await fetch(
      `${baseUrl}/api/v1/admin/reporting/maba/${mabaId}?mingguId=${mingguId}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()).data;
    expect(detail.riwayatSelesai).toHaveLength(1);
    const t2022 = detail.thresholdAngkatan.find((t: { angkatan: number }) => t.angkatan === 2022);
    expect(t2022.tercapai).toBe(1);
    expect(t2022.kekurangan).toBe(3);
  });
});
