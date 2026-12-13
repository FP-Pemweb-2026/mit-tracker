import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let mabaToken = "";
let wargaToken = "";
let mingguId = 0;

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

  [mabaToken, wargaToken] = await Promise.all([
    login("budi.maba@mit.local"),
    login("andi.warga@mit.local"),
  ]);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 72 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 72,
      tanggalMulai: new Date("2027-01-11T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-01-17T00:00:00.000Z"),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  mingguId = minggu.id;

  const [andi, dewi, raka, kelompokA, kelompokC] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "dewi.warga@mit.local" } }),
    prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } }),
    prisma.kelompokWarga.findUniqueOrThrow({ where: { namaKelompok: "Kelompok A" } }),
    prisma.kelompokWarga.findUniqueOrThrow({ where: { namaKelompok: "Kelompok C" } }),
  ]);

  // Kelompok A AVAIL (Andi 2022 + Dewi 2023)
  await prisma.ketersediaanMingguan.create({
    data: {
      kelompokId: kelompokA.id,
      mingguId,
      updatedById: andi.id,
      isAvailable: true,
      catatanKetersediaan: "Tersedia sore hari",
      wargaPeserta: {
        create: [
          { wargaId: andi.id, isFromKelompok: true },
          { wargaId: dewi.id, isFromKelompok: true },
        ],
      },
    },
  });

  // Kelompok C NOT AVAIL (must NOT appear in Maba explorer)
  await prisma.ketersediaanMingguan.create({
    data: {
      kelompokId: kelompokC.id,
      mingguId,
      updatedById: raka.id,
      isAvailable: false,
      wargaPeserta: {
        create: [{ wargaId: raka.id, isFromKelompok: true }],
      },
    },
  });
});

afterAll(async () => {
  if (mingguId) {
    await prisma.ketersediaanMingguan.deleteMany({ where: { mingguId } });
    await prisma.mingguMit.deleteMany({ where: { id: mingguId } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Maba Ketersediaan Explorer & Directory API (v2.1)", () => {
  it("enforces MABA role and filters AVAIL groups by angkatan, kelompokId, and search", async () => {
    const forbidden = await fetch(`${baseUrl}/api/v1/maba/ketersediaan`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(forbidden.status).toBe(403);

    // List all AVAIL in minggu 72 -> only Kelompok A
    const listRes = await fetch(
      `${baseUrl}/api/v1/maba/ketersediaan?mingguId=${mingguId}`,
      { headers: { Authorization: `Bearer ${mabaToken}` } }
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()).data;
    expect(listData.items.length).toBe(1);
    expect(listData.items[0].kelompok.namaKelompok).toBe("Kelompok A");
    expect(listData.items[0].wargaAvail.length).toBe(2);

    // Filter by angkatan=2023 (Dewi) -> matches Kelompok A
    const by2023 = await fetch(
      `${baseUrl}/api/v1/maba/ketersediaan?mingguId=${mingguId}&angkatan=2023`,
      { headers: { Authorization: `Bearer ${mabaToken}` } }
    );
    expect((await by2023.json()).data.items.length).toBe(1);

    // Filter by angkatan=2024 -> 0 items
    const by2024 = await fetch(
      `${baseUrl}/api/v1/maba/ketersediaan?mingguId=${mingguId}&angkatan=2024`,
      { headers: { Authorization: `Bearer ${mabaToken}` } }
    );
    expect((await by2024.json()).data.items.length).toBe(0);

    // Search fellow Maba directory (excludes current user Budi)
    const dirRes = await fetch(
      `${baseUrl}/api/v1/maba/ketersediaan/directory?search=Citra`,
      { headers: { Authorization: `Bearer ${mabaToken}` } }
    );
    expect(dirRes.status).toBe(200);
    const dirData = (await dirRes.json()).data;
    expect(dirData.some((m: { nama: string }) => m.nama.includes("Citra"))).toBe(true);
    expect(dirData.some((m: { nama: string }) => m.nama.includes("Budi"))).toBe(false);
  });
});
