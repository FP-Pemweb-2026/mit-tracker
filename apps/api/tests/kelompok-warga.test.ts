import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let mabaToken = "";

async function login(identifier: string, password = "password123") {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  const body = await res.json();
  return body.data.accessToken as string;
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
});

afterAll(async () => {
  await prisma.kelompokWarga.deleteMany({
    where: { namaKelompok: { startsWith: "Test Kelompok" } },
  });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Kelompok Warga API (#5)", () => {
  it("allows any authenticated role to list kelompok-warga and blocks non-admin from mutations", async () => {
    const listRes = await fetch(`${baseUrl}/api/v1/kelompok-warga`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.success).toBe(true);
    expect(listBody.data.length).toBeGreaterThanOrEqual(3);
    expect(typeof listBody.data[0].jumlahWarga).toBe("number");

    const createAsMaba = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ namaKelompok: "Test Kelompok Forbidden", targetMinKomposisi: 2 }),
    });
    expect(createAsMaba.status).toBe(403);
  });

  it("validates duplicate case-insensitive names, negative/decimal targets, member mapping, and safe delete", async () => {
    // Negative target -> 422
    const negRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ namaKelompok: "Test Kelompok Neg", targetMinKomposisi: -1 }),
    });
    expect(negRes.status).toBe(422);

    // Decimal target -> 422
    const decRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ namaKelompok: "Test Kelompok Dec", targetMinKomposisi: 2.5 }),
    });
    expect(decRes.status).toBe(422);

    // Create -> 201
    const createRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        namaKelompok: "Test Kelompok Z",
        deskripsi: "Kelompok uji",
        targetMinKomposisi: 3,
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;

    // Duplicate case-insensitive + trimmed -> 409
    const dupRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        namaKelompok: "  test kelompok z ",
        targetMinKomposisi: 3,
      }),
    });
    expect(dupRes.status).toBe(409);

    // Assign non-WARGA (MABA) -> 422
    const maba = await prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } });
    const badMemberRes = await fetch(
      `${baseUrl}/api/v1/admin/kelompok-warga/${created.id}/members`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ wargaIds: [maba.id] }),
      }
    );
    expect(badMemberRes.status).toBe(422);

    // Assign valid WARGA, check 409 delete, then restore WARGA & delete -> 200
    const warga = await prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } });
    const origKelompokId = warga.kelompokId;

    const assignRes = await fetch(
      `${baseUrl}/api/v1/admin/kelompok-warga/${created.id}/members`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ wargaIds: [warga.id] }),
      }
    );
    expect(assignRes.status).toBe(200);
    expect((await assignRes.json()).data.jumlahWarga).toBe(1);

    // Delete while occupied -> 409
    const delOccupied = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delOccupied.status).toBe(409);

    // Restore warga to original kelompok
    if (origKelompokId) {
      await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${origKelompokId}/members`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ wargaIds: [warga.id], mode: "add" }),
      });
    }

    // Update kelompok -> 200
    const patchRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${created.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ targetMinKomposisi: 5 }),
    });
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).data.targetMinKomposisi).toBe(5);

    // Delete now empty -> 200
    const delOk = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delOk.status).toBe(200);
  });
});
