import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let wargaToken = "";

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
});

afterAll(async () => {
  await prisma.mingguMit.deleteMany({ where: { nomorMinggu: { gte: 90 } } });
  // Ensure Minggu 1 stays active after test
  await prisma.mingguMit.updateMany({ where: { nomorMinggu: 1 }, data: { isActive: true } });
  await prisma.mingguMit.updateMany({ where: { nomorMinggu: { not: 1 } }, data: { isActive: false } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Minggu MIT API (#6)", () => {
  it("lists minggu for all authenticated roles and rejects non-admin mutations", async () => {
    const res = await fetch(`${baseUrl}/api/v1/minggu`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(2);
    expect(body.data[0].tanggalMulai).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const forbidden = await fetch(`${baseUrl}/api/v1/admin/minggu`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({
        nomorMinggu: 99,
        tanggalMulai: "2027-01-01",
        tanggalSelesai: "2027-01-07",
      }),
    });
    expect(forbidden.status).toBe(403);
  });

  it("enforces date order, no overlap, single active week, and safe deletion", async () => {
    // End < start -> 422
    const badRange = await fetch(`${baseUrl}/api/v1/admin/minggu`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nomorMinggu: 90,
        tanggalMulai: "2026-10-10",
        tanggalSelesai: "2026-10-05",
      }),
    });
    expect(badRange.status).toBe(422);

    // Overlap with seeded Minggu 1 (2026-09-01..2026-09-07) -> 409
    const overlap = await fetch(`${baseUrl}/api/v1/admin/minggu`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nomorMinggu: 90,
        tanggalMulai: "2026-09-05",
        tanggalSelesai: "2026-09-10",
      }),
    });
    expect(overlap.status).toBe(409);

    // Duplicate nomorMinggu -> 409
    const dupNomor = await fetch(`${baseUrl}/api/v1/admin/minggu`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nomorMinggu: 1,
        tanggalMulai: "2026-11-01",
        tanggalSelesai: "2026-11-07",
      }),
    });
    expect(dupNomor.status).toBe(409);

    // Create Minggu 90 (defaults targetMinWarga=8, isActive=false) -> 201
    const createdRes = await fetch(`${baseUrl}/api/v1/admin/minggu`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nomorMinggu: 90,
        tanggalMulai: "2026-11-01",
        tanggalSelesai: "2026-11-07",
      }),
    });
    expect(createdRes.status).toBe(201);
    const created = (await createdRes.json()).data;
    expect(created.targetMinWarga).toBe(8);
    expect(created.isActive).toBe(false);

    // Activate Minggu 90 -> only Minggu 90 should be active
    const activateRes = await fetch(`${baseUrl}/api/v1/admin/minggu/${created.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: true, targetMinWarga: 10 }),
    });
    expect(activateRes.status).toBe(200);
    const activeCount = await prisma.mingguMit.count({ where: { isActive: true } });
    expect(activeCount).toBe(1);

    // Delete while active -> 409
    const delActive = await fetch(`${baseUrl}/api/v1/admin/minggu/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delActive.status).toBe(409);

    // Reactivate Minggu 1, then delete Minggu 90 -> 200
    const minggu1 = await prisma.mingguMit.findUniqueOrThrow({ where: { nomorMinggu: 1 } });
    await fetch(`${baseUrl}/api/v1/admin/minggu/${minggu1.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: true }),
    });

    const delOk = await fetch(`${baseUrl}/api/v1/admin/minggu/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delOk.status).toBe(200);
  });
});
