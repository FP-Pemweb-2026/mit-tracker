import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { JadwalStatus, PermintaanStatus } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let wargaToken = "";
let budiToken = "";
let citraToken = "";
let futureMingguId = 0;
let pastMingguId = 0;
let pastDateInside = "";
let futureDateA = "";
let futureDateB = "";
let kelompokAId = 0;
let kelompokBId = 0;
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
  wargaToken = await login("andi.warga@mit.local");
  budiToken = await login("budi.maba@mit.local");
  citraToken = await login("citra.maba@mit.local");

  const startIso = addDaysIso(20);
  const endIso = addDaysIso(26);
  futureDateA = addDaysIso(21);
  futureDateB = addDaysIso(22);

  const pastStartIso = addDaysIso(-14);
  const pastEndIso = addDaysIso(-8);
  pastDateInside = addDaysIso(-10);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [72, 74] } } });
  const futureMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 72,
      tanggalMulai: new Date(`${startIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${endIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  futureMingguId = futureMinggu.id;

  const pastMinggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 74,
      tanggalMulai: new Date(`${pastStartIso}T00:00:00.000Z`),
      tanggalSelesai: new Date(`${pastEndIso}T00:00:00.000Z`),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  pastMingguId = pastMinggu.id;

  const [andi, siti, raka, budi, citra] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "siti.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } }),
  ]);

  kelompokAId = andi.kelompokId!;
  kelompokBId = siti.kelompokId!;

  const pastAndiSlot = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: andi.id,
      mingguId: pastMingguId,
      tanggal: new Date(`${pastDateInside}T00:00:00.000Z`),
      jamMulai: "10:00",
      jamSelesai: "11:00",
      kuotaMaks: 3,
      lokasiDefault: "Kantin Lama",
      status: JadwalStatus.OPEN,
    },
  });

  const futureAndiOpenSlot = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: andi.id,
      mingguId: futureMingguId,
      tanggal: new Date(`${futureDateA}T00:00:00.000Z`),
      jamMulai: "13:00",
      jamSelesai: "15:00",
      kuotaMaks: 3,
      lokasiDefault: "Kantin Pusat",
      catatanSlot: "Bawa buku MIT",
      status: JadwalStatus.OPEN,
    },
  });

  const futureAndiClosedSlot = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: andi.id,
      mingguId: futureMingguId,
      tanggal: new Date(`${futureDateA}T00:00:00.000Z`),
      jamMulai: "16:00",
      jamSelesai: "17:00",
      kuotaMaks: 2,
      status: JadwalStatus.CLOSED,
    },
  });

  const futureSitiSlot = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: siti.id,
      mingguId: futureMingguId,
      tanggal: new Date(`${futureDateA}T00:00:00.000Z`),
      jamMulai: "15:00",
      jamSelesai: "17:00",
      kuotaMaks: 3,
      lokasiDefault: "Gazebo",
      status: JadwalStatus.OPEN,
    },
  });

  const futureRakaFullSlot = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: raka.id,
      mingguId: futureMingguId,
      tanggal: new Date(`${futureDateB}T00:00:00.000Z`),
      jamMulai: "09:00",
      jamSelesai: "10:00",
      kuotaMaks: 1,
      lokasiDefault: "Perpustakaan",
      status: JadwalStatus.FULL,
    },
  });

  const futureRakaOpenSlot = await prisma.jadwalKetersediaan.create({
    data: {
      wargaId: raka.id,
      mingguId: futureMingguId,
      tanggal: new Date(`${futureDateB}T00:00:00.000Z`),
      jamMulai: "14:00",
      jamSelesai: "16:00",
      kuotaMaks: 4,
      lokasiDefault: "Taman Alumni",
      status: JadwalStatus.OPEN,
    },
  });

  createdSlotIds.push(
    pastAndiSlot.id,
    futureAndiOpenSlot.id,
    futureAndiClosedSlot.id,
    futureSitiSlot.id,
    futureRakaFullSlot.id,
    futureRakaOpenSlot.id
  );

  await prisma.permintaanMit.createMany({
    data: [
      {
        mabaId: budi.id,
        wargaId: andi.id,
        jadwalId: pastAndiSlot.id,
        mingguId: pastMingguId,
        status: PermintaanStatus.COMPLETED,
      },
      {
        mabaId: budi.id,
        wargaId: siti.id,
        jadwalId: futureSitiSlot.id,
        mingguId: futureMingguId,
        status: PermintaanStatus.PENDING,
      },
      {
        mabaId: citra.id,
        wargaId: raka.id,
        jadwalId: futureRakaFullSlot.id,
        mingguId: futureMingguId,
        status: PermintaanStatus.APPROVED,
      },
    ],
  });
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
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { in: [72, 74] } } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Maba Jadwal Ketersediaan API (#10)", () => {
  it("enforces auth, MABA role, and 400 validation for invalid query params", async () => {
    const noAuth = await fetch(`${baseUrl}/api/v1/maba/jadwal`);
    expect(noAuth.status).toBe(401);

    const asWarga = await fetch(`${baseUrl}/api/v1/maba/jadwal`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(asWarga.status).toBe(403);

    const asAdmin = await fetch(`${baseUrl}/api/v1/maba/jadwal`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status).toBe(403);

    const invalidQueries = [
      "mingguId=abc",
      "kelompokId=0",
      "tanggal=2026-02-30",
      "onlyAvailable=maybe",
      "sortBy=invalid",
      "sortOrder=up",
      "limit=200",
    ];

    for (const q of invalidQueries) {
      const res = await fetch(`${baseUrl}/api/v1/maba/jadwal?${q}`, {
        headers: { Authorization: `Bearer ${budiToken}` },
      });
      expect(res.status).toBe(400);
    }
  });

  it("hides CLOSED and past slots and computes mabaStatus priority accurately", async () => {
    const pastRes = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${pastMingguId}`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(pastRes.status).toBe(200);
    expect((await pastRes.json()).data).toEqual([]);

    const budiRes = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${futureMingguId}`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(budiRes.status).toBe(200);
    const budiItems = (await budiRes.json()).data as Array<{
      id: number;
      status: string;
      terisi: number;
      sisaKuota: number;
      mabaStatus: string;
      warga: { nama: string; kelompok: { id: number; namaKelompok: string } | null };
    }>;

    expect(budiItems.length).toBe(4);
    expect(budiItems.some((item) => item.status === "CLOSED")).toBe(false);

    const andiSlot = budiItems.find((item) => item.warga.nama === "Andi Wijaya");
    const sitiSlot = budiItems.find((item) => item.warga.nama === "Siti Rahmawati");
    const rakaFull = budiItems.find(
      (item) => item.warga.nama === "Raka Pratama" && item.status === "FULL"
    );
    const rakaOpen = budiItems.find(
      (item) => item.warga.nama === "Raka Pratama" && item.status === "OPEN"
    );

    expect(andiSlot?.mabaStatus).toBe("ALREADY_MET");
    expect(andiSlot?.warga.kelompok?.namaKelompok).toBe("Kelompok A");
    expect(sitiSlot?.mabaStatus).toBe("ALREADY_REQUESTED");
    expect(rakaFull?.terisi).toBe(1);
    expect(rakaFull?.sisaKuota).toBe(0);
    expect(rakaFull?.mabaStatus).toBe("FULL");
    expect(rakaOpen?.terisi).toBe(0);
    expect(rakaOpen?.sisaKuota).toBe(4);
    expect(rakaOpen?.mabaStatus).toBe("AVAILABLE");

    const citraRes = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${futureMingguId}&search=raka`,
      { headers: { Authorization: `Bearer ${citraToken}` } }
    );
    expect(citraRes.status).toBe(200);
    const citraRakaItems = (await citraRes.json()).data as Array<{ mabaStatus: string }>;
    expect(citraRakaItems.length).toBe(2);
    expect(citraRakaItems.every((item) => item.mabaStatus === "ALREADY_MET")).toBe(true);
  });

  it("supports kelompokId, tanggal, search, onlyAvailable, sorting, and pagination", async () => {
    const byKelompok = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?minggu_id=${futureMingguId}&kelompok_id=${kelompokBId}`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(byKelompok.status).toBe(200);
    const kelompokItems = (await byKelompok.json()).data as Array<{
      warga: { nama: string; kelompok: { id: number } };
    }>;
    expect(kelompokItems.length).toBe(1);
    expect(kelompokItems[0]!.warga.nama).toBe("Siti Rahmawati");

    const byTanggal = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${futureMingguId}&tanggal=${futureDateB}`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(byTanggal.status).toBe(200);
    expect((await byTanggal.json()).data.length).toBe(2);

    const onlyAvail = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${futureMingguId}&onlyAvailable=true`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(onlyAvail.status).toBe(200);
    const availItems = (await onlyAvail.json()).data as Array<{ mabaStatus: string }>;
    expect(availItems.length).toBe(1);
    expect(availItems[0]!.mabaStatus).toBe("AVAILABLE");

    const sortedPaged = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${futureMingguId}&sortBy=sisaKuota&sortOrder=desc&page=1&limit=2`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(sortedPaged.status).toBe(200);
    const pagedItems = (await sortedPaged.json()).data as Array<{ sisaKuota: number }>;
    expect(pagedItems.length).toBe(2);
    expect(pagedItems[0]!.sisaKuota).toBeGreaterThanOrEqual(pagedItems[1]!.sisaKuota);

    const byKelompokA = await fetch(
      `${baseUrl}/api/v1/maba/jadwal?mingguId=${futureMingguId}&kelompokId=${kelompokAId}&search=andi`,
      { headers: { Authorization: `Bearer ${budiToken}` } }
    );
    expect(byKelompokA.status).toBe(200);
    expect((await byKelompokA.json()).data.length).toBe(1);
  });
});
