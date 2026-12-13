import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { Role } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let maba1Token = "";
let maba2Token = "";
let wargaToken = "";
let mingguId = 0;
let ketersediaanAvailId = 0;
let ketersediaanClosedId = 0;
const extraMabaIds: number[] = [];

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

  [maba1Token, maba2Token, wargaToken] = await Promise.all([
    login("budi.maba@mit.local"),
    login("citra.maba@mit.local"),
    login("andi.warga@mit.local"),
  ]);

  // Ensure AturanMit defaults are 4 / 12 / 22:00
  await prisma.aturanMit.upsert({
    where: { id: 1 },
    update: {
      warnMaxMabaPerForum: 4,
      warnMaxMabaPerWargaMinggu: 12,
      warnJamSelesaiMaks: "22:00",
    },
    create: {
      id: 1,
      warnMaxMabaPerForum: 4,
      warnMaxMabaPerWargaMinggu: 12,
      warnJamSelesaiMaks: "22:00",
    },
  });

  // Create 3 extra test Maba so we can test 5-maba group (> 4 warning)
  await prisma.user.deleteMany({
    where: { email: { startsWith: "extra.maba.req" } },
  });
  const passwordHash = await Bun.password.hash("password123", { algorithm: "bcrypt", cost: 4 });
  for (let i = 1; i <= 3; i++) {
    const u = await prisma.user.create({
      data: {
        nimNrp: `502525880${i}`,
        nama: `Extra Maba ${i}`,
        email: `extra.maba.req${i}@mit.local`,
        passwordHash,
        role: Role.MABA,
      },
    });
    extraMabaIds.push(u.id);
  }

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 73 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 73,
      tanggalMulai: new Date("2027-01-18T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-01-24T00:00:00.000Z"),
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

  const kAvail = await prisma.ketersediaanMingguan.create({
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
  ketersediaanAvailId = kAvail.id;

  const kClosed = await prisma.ketersediaanMingguan.create({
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
  ketersediaanClosedId = kClosed.id;
});

afterAll(async () => {
  if (mingguId) {
    await prisma.pertemuanMit.deleteMany({ where: { mingguId } });
    await prisma.ketersediaanMingguan.deleteMany({ where: { mingguId } });
    await prisma.mingguMit.deleteMany({ where: { id: mingguId } });
  }
  if (extraMabaIds.length > 0) {
    await prisma.notifikasi.deleteMany({ where: { userId: { in: extraMabaIds } } });
    await prisma.user.deleteMany({ where: { id: { in: extraMabaIds } } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Maba Request Jadwal + Multi-Maba + Soft Warnings API (v2.1)", () => {
  it("rejects request on unavailable group and outside-week dates, allows multi-maba with non-blocking warnings, and restricts cancel to pengaju", async () => {
    const citra = await prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } });

    // Unavailable group -> 400
    const closedRes = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${maba1Token}`,
      },
      body: JSON.stringify({
        ketersediaanId: ketersediaanClosedId,
        tanggalUsulan: "2027-01-20",
        jamMulaiUsulan: "16:00",
        jamSelesaiUsulan: "17:30",
      }),
    });
    expect(closedRes.status).toBe(400);

    // Date outside minggu range -> 422
    const badDateRes = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${maba1Token}`,
      },
      body: JSON.stringify({
        ketersediaanId: ketersediaanAvailId,
        tanggalUsulan: "2027-02-01",
        jamMulaiUsulan: "16:00",
        jamSelesaiUsulan: "17:30",
      }),
    });
    expect(badDateRes.status).toBe(422);

    // 5 maba (> 4) + jamSelesai 22:30 (> 22:00) -> STILL succeeds (201) with 2 soft warnings!
    const createRes = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${maba1Token}`,
      },
      body: JSON.stringify({
        ketersediaanId: ketersediaanAvailId,
        tanggalUsulan: "2027-01-20",
        jamMulaiUsulan: "21:00",
        jamSelesaiUsulan: "22:30",
        lokasiUsulan: "Kantin Pusat ITS",
        catatanMaba: "Kelompok maba 5 orang",
        mabaIds: [citra.id, ...extraMabaIds],
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;
    expect(created.pesertaMaba.length).toBe(5);
    expect(created.pesertaWarga.length).toBe(2);
    expect(created.warnings.length).toBe(2);

    // Invited maba (Citra) also sees this pertemuan in /maba/permintaan
    const citraListRes = await fetch(`${baseUrl}/api/v1/maba/permintaan?mingguId=${mingguId}`, {
      headers: { Authorization: `Bearer ${maba2Token}` },
    });
    expect(citraListRes.status).toBe(200);
    const citraList = (await citraListRes.json()).data;
    expect(citraList.some((p: { id: number }) => p.id === created.id)).toBe(true);

    // Non-pengaju Citra cannot cancel -> 403
    const nonPengajuCancel = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${created.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${maba2Token}`,
        },
        body: JSON.stringify({}),
      }
    );
    expect(nonPengajuCancel.status).toBe(403);

    // Pengaju Budi cancels -> 200
    const pengajuCancel = await fetch(
      `${baseUrl}/api/v1/maba/permintaan/${created.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${maba1Token}`,
        },
        body: JSON.stringify({ alasan: "Reschedule internal" }),
      }
    );
    expect(pengajuCancel.status).toBe(200);
    expect((await pengajuCancel.json()).data.status).toBe("CANCELLED");

    // Non-warga blocked on /warga/permintaan
    const wargaOnly = await fetch(`${baseUrl}/api/v1/warga/permintaan`, {
      headers: { Authorization: `Bearer ${maba1Token}` },
    });
    expect(wargaOnly.status).toBe(403);
    expect(wargaToken).toBeTruthy();
  });
});
