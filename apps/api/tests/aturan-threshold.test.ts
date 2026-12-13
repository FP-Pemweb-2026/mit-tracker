import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

const TINY_PNG_BASE64 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

let server: Server;
let baseUrl = "";
let adminToken = "";
let wargaToken = "";
let mabaToken = "";
let origAturan: {
  warnMaxMabaPerForum: number;
  warnMaxMabaPerWargaMinggu: number;
  warnJamSelesaiMaks: string;
} | null = null;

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

  [adminToken, wargaToken, mabaToken] = await Promise.all([
    login("admin@mit.local"),
    login("andi.warga@mit.local"),
    login("budi.maba@mit.local"),
  ]);

  origAturan = await prisma.aturanMit.findUnique({ where: { id: 1 } });
});

afterAll(async () => {
  await prisma.thresholdAngkatan.deleteMany({ where: { angkatan: 2029 } });
  if (origAturan) {
    await prisma.aturanMit.update({
      where: { id: 1 },
      data: {
        warnMaxMabaPerForum: origAturan.warnMaxMabaPerForum,
        warnMaxMabaPerWargaMinggu: origAturan.warnMaxMabaPerWargaMinggu,
        warnJamSelesaiMaks: origAturan.warnJamSelesaiMaks,
      },
    });
  }
  await prisma.user.updateMany({
    where: { email: "andi.warga@mit.local" },
    data: { savedTtdUrl: null },
  });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Aturan MIT, Threshold Angkatan & Saved Signature API (v2.1)", () => {
  it("allows reading and admin-only updating of AturanMit soft-warning rules", async () => {
    const getRes = await fetch(`${baseUrl}/api/v1/aturan`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(getRes.status).toBe(200);
    const current = (await getRes.json()).data;
    expect(current.warnMaxMabaPerForum).toBe(4);
    expect(current.warnMaxMabaPerWargaMinggu).toBe(12);
    expect(current.warnJamSelesaiMaks).toBe("22:00");

    const forbidden = await fetch(`${baseUrl}/api/v1/admin/aturan`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({ warnMaxMabaPerForum: 6 }),
    });
    expect(forbidden.status).toBe(403);

    const updateRes = await fetch(`${baseUrl}/api/v1/admin/aturan`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        warnMaxMabaPerForum: 6,
        warnMaxMabaPerWargaMinggu: 14,
        warnJamSelesaiMaks: "21:30",
      }),
    });
    expect(updateRes.status).toBe(200);
    const updated = (await updateRes.json()).data;
    expect(updated.warnMaxMabaPerForum).toBe(6);
    expect(updated.warnMaxMabaPerWargaMinggu).toBe(14);
    expect(updated.warnJamSelesaiMaks).toBe("21:30");
  });

  it("supports CRUD on ThresholdAngkatan with duplicate protection", async () => {
    const listRes = await fetch(`${baseUrl}/api/v1/threshold-angkatan`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()).data;
    expect(listData.totalTargetWarga).toBeGreaterThanOrEqual(100);

    const createRes = await fetch(`${baseUrl}/api/v1/admin/threshold-angkatan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ angkatan: 2029, targetMinWarga: 10 }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;
    expect(created.angkatan).toBe(2029);

    const dupRes = await fetch(`${baseUrl}/api/v1/admin/threshold-angkatan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ angkatan: 2029, targetMinWarga: 5 }),
    });
    expect(dupRes.status).toBe(409);

    const patchRes = await fetch(
      `${baseUrl}/api/v1/admin/threshold-angkatan/${created.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ targetMinWarga: 15 }),
      }
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).data.targetMinWarga).toBe(15);

    const delRes = await fetch(
      `${baseUrl}/api/v1/admin/threshold-angkatan/${created.id}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      }
    );
    expect(delRes.status).toBe(200);
  });

  it("allows WARGA to save, read via /auth/me, and delete default digital signature", async () => {
    const mabaPut = await fetch(`${baseUrl}/api/v1/auth/signature`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ ttdDigitalUrl: TINY_PNG_BASE64 }),
    });
    expect(mabaPut.status).toBe(403);

    const putRes = await fetch(`${baseUrl}/api/v1/auth/signature`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${wargaToken}`,
      },
      body: JSON.stringify({ ttdDigitalUrl: TINY_PNG_BASE64 }),
    });
    expect(putRes.status).toBe(200);
    expect((await putRes.json()).data.savedTtdUrl).toBe(TINY_PNG_BASE64);

    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect((await meRes.json()).data.savedTtdUrl).toBe(TINY_PNG_BASE64);

    const delRes = await fetch(`${baseUrl}/api/v1/auth/signature`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${wargaToken}` },
    });
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).data.savedTtdUrl).toBeNull();
  });
});
