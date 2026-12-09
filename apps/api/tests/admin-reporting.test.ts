import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { JadwalStatus, PermintaanStatus, Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let mabaToken = "";

const createdUserIds: number[] = [];
const createdJadwalIds: number[] = [];
const createdPermintaanIds: number[] = [];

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
  mabaToken = await login("budi.maba@mit.local");

  const minggu1 = await prisma.mingguMit.findUniqueOrThrow({ where: { nomorMinggu: 1 } });
  const andi = await prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } });
  const siti = await prisma.user.findUniqueOrThrow({ where: { email: "siti.warga@mit.local" } });
  const budi = await prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } });
  const citra = await prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } });

  // Create a warga without kelompok (kelompokId: null) to test left join edge case
  const hash = await Bun.password.hash("password123", { algorithm: "bcrypt", cost: 4 });
  const wargaNoGroup = await prisma.user.create({
    data: {
      nimNrp: "TESTWARGA99",
      nama: "Warga Tanpa Kelompok",
      email: "warga.nogroup@mit.local",
      passwordHash: hash,
      role: Role.WARGA,
      kelompokId: null,
    },
  });
  createdUserIds.push(wargaNoGroup.id);

  // Andi has 1 FULL slot + 1 OPEN slot -> aggregate status MUST be OPEN
  const slotFull = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: andi.id,
      mingguId: minggu1.id,
      tanggal: new Date("2026-09-02T00:00:00.000Z"),
      jamMulai: "10:00",
      jamSelesai: "11:00",
      kuotaMaks: 1,
      status: JadwalStatus.FULL,
    },
  });
  const slotOpen = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: andi.id,
      mingguId: minggu1.id,
      tanggal: new Date("2026-09-03T00:00:00.000Z"),
      jamMulai: "14:00",
      jamSelesai: "15:00",
      kuotaMaks: 3,
      status: JadwalStatus.OPEN,
    },
  });
  // Siti has only 1 FULL slot -> aggregate status MUST be FULL
  const slotSitiFull = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: siti.id,
      mingguId: minggu1.id,
      tanggal: new Date("2026-09-04T00:00:00.000Z"),
      jamMulai: "15:00",
      jamSelesai: "16:00",
      kuotaMaks: 1,
      status: JadwalStatus.FULL,
    },
  });
  createdJadwalIds.push(slotFull.id, slotOpen.id, slotSitiFull.id);

  // Create completed + approved + pending requests
  const p1 = await prisma.permintaanMit.create({
    data: {
      jadwalId: slotFull.id,
      mabaId: budi.id,
      wargaId: andi.id,
      mingguId: minggu1.id,
      diajukanOlehId: budi.id,
      status: PermintaanStatus.COMPLETED,
      lokasiFinal: "Kantin Pusat",
      approvedAt: new Date("2026-09-01T10:00:00.000Z"),
      completedAt: new Date("2026-09-02T11:00:00.000Z"),
    },
  });
  const p2 = await prisma.permintaanMit.create({
    data: {
      jadwalId: slotOpen.id,
      mabaId: citra.id,
      wargaId: andi.id,
      mingguId: minggu1.id,
      diajukanOlehId: citra.id,
      status: PermintaanStatus.PENDING,
    },
  });
  const p3 = await prisma.permintaanMit.create({
    data: {
      jadwalId: slotSitiFull.id,
      mabaId: budi.id,
      wargaId: siti.id,
      mingguId: minggu1.id,
      diajukanOlehId: budi.id,
      status: PermintaanStatus.APPROVED,
      lokasiFinal: "Perpustakaan",
      approvedAt: new Date("2026-09-01T12:00:00.000Z"),
    },
  });
  createdPermintaanIds.push(p1.id, p2.id, p3.id);
});

afterAll(async () => {
  if (createdPermintaanIds.length > 0) {
    await prisma.permintaanMit.deleteMany({ where: { id: { in: createdPermintaanIds } } });
  }
  if (createdJadwalIds.length > 0) {
    await prisma.jadwalKetersediaan.deleteMany({ where: { id: { in: createdJadwalIds } } });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Admin Monitoring & Reporting API (#22)", () => {
  it("restricts monitoring & reporting endpoints to ADMIN only", async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/monitoring/warga`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(res.status).toBe(403);
  });

  it("monitors warga status accurately (OPEN over FULL, NOT_OPENED, null kelompok included)", async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/monitoring/warga`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const items = body.data.items as Array<Record<string, unknown>>;

    const andiRow = items.find((i) => i.nimNrp === "5025221001");
    expect(andiRow).toBeDefined();
    expect(andiRow!.statusMinggu).toBe("OPEN");
    expect(andiRow!.totalSlot).toBe(2);
    expect(andiRow!.requestMasuk).toBe(2);
    expect(andiRow!.totalAcc).toBe(1);
    expect(andiRow!.totalSelesai).toBe(1);

    const sitiRow = items.find((i) => i.nimNrp === "5025221002");
    expect(sitiRow!.statusMinggu).toBe("FULL");
    expect(sitiRow!.totalAcc).toBe(1);
    expect(sitiRow!.totalSelesai).toBe(0);

    // Warga with kelompokId: null MUST still appear
    const noGroupRow = items.find((i) => i.nimNrp === "TESTWARGA99");
    expect(noGroupRow).toBeDefined();
    expect(noGroupRow!.kelompok).toBeNull();
    expect(noGroupRow!.statusMinggu).toBe("NOT_OPENED");

    // Status filter works
    const onlyFull = await fetch(`${baseUrl}/api/v1/admin/monitoring/warga?status=FULL`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const fullItems = (await onlyFull.json()).data.items as Array<Record<string, unknown>>;
    expect(fullItems.every((i) => i.statusMinggu === "FULL")).toBe(true);
  });

  it("returns maba reporting summary, list, and detail with composition gaps", async () => {
    const listRes = await fetch(`${baseUrl}/api/v1/admin/reporting/maba`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.data.summary.totalMaba).toBeGreaterThanOrEqual(3);

    const budiItem = listBody.data.items.find(
      (i: { nimNrp: string }) => i.nimNrp === "5025251001"
    );
    expect(budiItem).toBeDefined();
    expect(budiItem.totalTtdSah).toBe(1);
    expect(budiItem.mingguTercapai).toBe(1);
    expect(budiItem.mingguTarget).toBe(8);
    expect(budiItem.memenuhiMinggu).toBe(false);
    expect(budiItem.memenuhiKomposisi).toBe(false);

    // Detail endpoint
    const detailRes = await fetch(
      `${baseUrl}/api/v1/admin/reporting/maba/${budiItem.mabaId}`,
      {
        headers: { Authorization: `Bearer ${adminToken}` },
      }
    );
    expect(detailRes.status).toBe(200);
    const detailBody = await detailRes.json();
    expect(detailBody.data.ringkasan.totalTtdSah).toBe(1);
    expect(detailBody.data.riwayatSelesai).toHaveLength(1);
    const kelompokA = detailBody.data.komposisi.find(
      (k: { namaKelompok: string }) => k.namaKelompok === "Kelompok A"
    );
    expect(kelompokA.tercapai).toBe(1);
    expect(kelompokA.kekurangan).toBe(3);
    expect(kelompokA.terpenuhi).toBe(false);
  });
});
