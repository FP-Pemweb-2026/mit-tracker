import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let mabaToken = "";
let wargaAToken = "";
let wargaCToken = "";
let mingguId = 0;
let ketersediaanAId = 0;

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

  [mabaToken, wargaAToken, wargaCToken] = await Promise.all([
    login("budi.maba@mit.local"),
    login("andi.warga@mit.local"),
    login("raka.warga@mit.local"),
  ]);

  await prisma.aturanMit.upsert({
    where: { id: 1 },
    update: { warnMaxMabaPerForum: 4, warnMaxMabaPerWargaMinggu: 12, warnJamSelesaiMaks: "22:00" },
    create: { id: 1, warnMaxMabaPerForum: 4, warnMaxMabaPerWargaMinggu: 12, warnJamSelesaiMaks: "22:00" },
  });

  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: 74 } });
  const minggu = await prisma.mingguMit.create({
    data: {
      nomorMinggu: 74,
      tanggalMulai: new Date("2027-01-25T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-01-31T00:00:00.000Z"),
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

  const kA = await prisma.ketersediaanMingguan.create({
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
  ketersediaanAId = kA.id;
});

afterAll(async () => {
  await prisma.aturanMit.update({
    where: { id: 1 },
    data: { warnMaxMabaPerWargaMinggu: 12 },
  });
  if (mingguId) {
    await prisma.pertemuanMit.deleteMany({ where: { mingguId } });
    await prisma.ketersediaanMingguan.deleteMany({ where: { mingguId } });
    await prisma.mingguMit.deleteMany({ where: { id: mingguId } });
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Warga Flexible ACC, Reject, Cancel & Weekly Soft Warning API (v2.1)", () => {
  it("allows flexible wargaIds on ACC (including outside warga), returns weekly soft warning, and enforces group authorization", async () => {
    const [andi, raka, citra] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "andi.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "citra.maba@mit.local" } }),
    ]);

    // Lower weekly limit to 1 temporarily to verify non-blocking soft warning on ACC
    await prisma.aturanMit.update({
      where: { id: 1 },
      data: { warnMaxMabaPerWargaMinggu: 1 },
    });

    const req1Res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({
        ketersediaanId: ketersediaanAId,
        tanggalUsulan: "2027-01-27",
        jamMulaiUsulan: "16:00",
        jamSelesaiUsulan: "17:00",
        mabaIds: [citra.id],
      }),
    });
    const req1 = (await req1Res.json()).data;

    // Outside warga Raka (not in Kelompok A and not in request) cannot approve -> 403
    const forbiddenApprove = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${req1.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaCToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: "2027-01-27T09:00:00.000Z",
          lokasiFinal: "Kantin",
        }),
      }
    );
    expect(forbiddenApprove.status).toBe(403);

    // Andi approves with Andi + Raka (outside warga added!) -> 200 + non-blocking weekly warning
    const approveRes = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${req1.id}/approve`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaAToken}`,
        },
        body: JSON.stringify({
          waktuPertemuanFinal: "2027-01-27T09:00:00.000Z",
          lokasiFinal: "Kantin Teknik",
          gmapsUrlFinal: "https://maps.google.com/?q=ITS",
          wargaIds: [andi.id, raka.id],
        }),
      }
    );
    expect(approveRes.status).toBe(200);
    const approved = (await approveRes.json()).data;
    expect(approved.status).toBe("APPROVED");
    expect(approved.pesertaWarga.map((w: { id: number }) => w.id)).toEqual(
      expect.arrayContaining([andi.id, raka.id])
    );
    expect(approved.warnings.length).toBeGreaterThanOrEqual(1);

    // Now Raka IS part of this meeting, so Raka CAN cancel it -> 200
    const rakaCancel = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${req1.id}/cancel`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaCToken}`,
        },
        body: JSON.stringify({ alasan: "Berhalangan mendadak" }),
      }
    );
    expect(rakaCancel.status).toBe(200);
    expect((await rakaCancel.json()).data.status).toBe("CANCELLED");

    // Create second request & test reject
    const req2Res = await fetch(`${baseUrl}/api/v1/maba/permintaan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({
        ketersediaanId: ketersediaanAId,
        tanggalUsulan: "2027-01-28",
        jamMulaiUsulan: "18:00",
        jamSelesaiUsulan: "19:00",
      }),
    });
    const req2 = (await req2Res.json()).data;

    const rejectRes = await fetch(
      `${baseUrl}/api/v1/warga/permintaan/${req2.id}/reject`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaAToken}`,
        },
        body: JSON.stringify({ alasan: "Jadwal bentrok kuliah" }),
      }
    );
    expect(rejectRes.status).toBe(200);
    expect((await rejectRes.json()).data.status).toBe("REJECTED");
  });
});
