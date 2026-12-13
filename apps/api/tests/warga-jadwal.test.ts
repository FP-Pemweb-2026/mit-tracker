import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let wargaAToken = "";
let wargaBToken = "";
let mabaToken = "";
let mingguTestId = 0;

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

  [wargaAToken, wargaBToken, mabaToken] = await Promise.all([
    login("andi.warga@mit.local"),
    login("siti.warga@mit.local"),
    login("budi.maba@mit.local"),
  ]);

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 71 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 71,
      tanggalMulai: new Date("2027-01-04T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-01-10T00:00:00.000Z"),
      targetMinWarga: 8,
      isActive: false,
    },
  });
  mingguTestId = minggu.id;
});

afterAll(async () => {
  if (mingguTestId) {
    await prisma.ketersediaanMingguan.deleteMany({
      where: { mingguId: mingguTestId },
    });
    await prisma.mingguMit.deleteMany({ where: { id: mingguTestId } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Warga Ketersediaan Mingguan API (v2.1 Avail/Tidak Avail + Checklist)", () => {
  it("blocks MABA and lets WARGA toggle AVAIL with group checklist + outside warga", async () => {
    const forbidden = await fetch(`${baseUrl}/api/v1/warga/ketersediaan`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(forbidden.status).toBe(403);

    // Initial GET on minggu 71 -> default isAvailable=false, all group members pre-selected
    const getInit = await fetch(
      `${baseUrl}/api/v1/warga/ketersediaan?mingguId=${mingguTestId}`,
      { headers: { Authorization: `Bearer ${wargaAToken}` } }
    );
    expect(getInit.status).toBe(200);
    const initData = (await getInit.json()).data;
    expect(initData.ketersediaan.isAvailable).toBe(false);
    expect(initData.anggotaKelompok.length).toBeGreaterThanOrEqual(3);

    const [andi, dewi, raka] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "dewi.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } }),
    ]);

    // Directory search excludes own group when excludeOwnGroup=true
    const dirRes = await fetch(
      `${baseUrl}/api/v1/warga/ketersediaan/directory?excludeOwnGroup=true&search=Raka`,
      { headers: { Authorization: `Bearer ${wargaAToken}` } }
    );
    expect(dirRes.status).toBe(200);
    const dirData = (await dirRes.json()).data;
    expect(dirData.some((u: { id: number }) => u.id === raka.id)).toBe(true);
    expect(dirData.some((u: { id: number }) => u.id === andi.id)).toBe(false);

    // Set AVAIL with subset of group (Andi + Dewi) + outside warga (Raka)
    const putAvail = await fetch(`${baseUrl}/api/v1/warga/ketersediaan`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaAToken}`,
      },
      body: JSON.stringify({
        mingguId: mingguTestId,
        isAvailable: true,
        catatanKetersediaan: "Weekdays jam 16.00 - 20.00 WIB",
        lokasiDefault: "Kantin Teknik ITS",
        gmapsUrlDefault: "https://maps.google.com/?q=ITS",
        wargaIds: [andi.id, dewi.id, raka.id],
      }),
    });
    expect(putAvail.status).toBe(200);
    const availData = (await putAvail.json()).data;
    expect(availData.ketersediaan.isAvailable).toBe(true);
    expect(availData.wargaLuar.map((w: { id: number }) => w.id)).toEqual([raka.id]);
    expect(availData.selectedWargaIds).toEqual(expect.arrayContaining([andi.id, dewi.id, raka.id]));

    // Empty wargaIds while isAvailable=true -> 422
    const emptyWargaRes = await fetch(`${baseUrl}/api/v1/warga/ketersediaan`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaBToken}`,
      },
      body: JSON.stringify({
        mingguId: mingguTestId,
        isAvailable: true,
        wargaIds: [],
      }),
    });
    expect(emptyWargaRes.status).toBe(422);

    // Non-https gmaps -> 422
    const badUrlRes = await fetch(`${baseUrl}/api/v1/warga/ketersediaan`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaAToken}`,
      },
      body: JSON.stringify({
        mingguId: mingguTestId,
        isAvailable: false,
        gmapsUrlDefault: "http://maps.google.com",
        wargaIds: [andi.id],
      }),
    });
    expect(badUrlRes.status).toBe(422);
  });
});
