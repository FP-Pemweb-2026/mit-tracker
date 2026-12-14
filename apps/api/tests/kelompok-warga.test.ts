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

describe("Kelompok Warga API (v2.1 cross-angkatan + PIC + rules)", () => {
  it("allows any authenticated role to list kelompok-warga and blocks non-admin from mutations", async () => {
    const listRes = await fetch(`${baseUrl}/api/v1/kelompok-warga`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.success).toBe(true);
    expect(listBody.data.length).toBeGreaterThanOrEqual(3);
    expect(typeof listBody.data[0].jumlahWarga).toBe("number");
    expect(Array.isArray(listBody.data[0].anggota)).toBe(true);

    const createAsMaba = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mabaToken}`,
      },
      body: JSON.stringify({ namaKelompok: "Test Kelompok Forbidden" }),
    });
    expect(createAsMaba.status).toBe(403);
  });

  it("validates duplicate names, PIC role, member mapping, and safe delete", async () => {
    const maba = await prisma.user.findUniqueOrThrow({ where: { email: "budi.maba@mit.local" } });
    const warga = await prisma.user.findUniqueOrThrow({ where: { email: "raka.warga@mit.local" } });
    const origKelompokId = warga.kelompokId;

    // Non-WARGA PIC -> 422
    const badPicRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        namaKelompok: "Test Kelompok Bad PIC",
        picUserId: maba.id,
      }),
    });
    expect(badPicRes.status).toBe(422);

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
        kontakPic: "wa.me/6281234567890",
        rules: "1. Maksimal jam 22.00 WIB",
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;
    expect(created.kontakPic).toBe("wa.me/6281234567890");
    expect(created.rules).toBe("1. Maksimal jam 22.00 WIB");

    // Duplicate case-insensitive + trimmed -> 409
    const dupRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        namaKelompok: "  test kelompok z ",
      }),
    });
    expect(dupRes.status).toBe(409);

    // Assign non-WARGA (MABA) -> 422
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

    // Restore warga to original kelompok (and restore PIC if Kelompok C)
    if (origKelompokId) {
      await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${origKelompokId}/members`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ wargaIds: [warga.id], mode: "add" }),
      });
      await prisma.kelompokWarga.update({
        where: { id: origKelompokId },
        data: { picUserId: warga.id },
      });
    }

    // Update kelompok rules -> 200
    const patchRes = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${created.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ rules: "Aturan diperbarui" }),
    });
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).data.rules).toBe("Aturan diperbarui");

    // Delete now empty -> 200
    const delOk = await fetch(`${baseUrl}/api/v1/admin/kelompok-warga/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delOk.status).toBe(200);
  });

  it("lets WARGA view and edit their own kelompok (no rename, PIC must be member)", async () => {
    const wargaToken = await login("siti.warga@mit.local");
    const kb = await prisma.kelompokWarga.findUniqueOrThrow({
      where: { namaKelompok: "Kelompok B" },
    });
    const original = {
      kontakPic: kb.kontakPic,
      rules: kb.rules,
      deskripsi: kb.deskripsi,
    };

    try {
      const mine = await fetch(`${baseUrl}/api/v1/kelompok-warga/mine`, {
        headers: { Authorization: `Bearer ${wargaToken}` },
      });
      expect(mine.status).toBe(200);
      expect((await mine.json()).data.namaKelompok).toBe("Kelompok B");

      // Rename by warga -> 400
      const rename = await fetch(`${baseUrl}/api/v1/kelompok-warga/mine`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaToken}`,
        },
        body: JSON.stringify({ namaKelompok: "Nama Baru" }),
      });
      expect(rename.status).toBe(400);

      // PIC must be a member of the same kelompok -> 422
      const andi = await prisma.user.findUniqueOrThrow({
        where: { email: "andi.warga@mit.local" },
      });
      const badPic = await fetch(`${baseUrl}/api/v1/kelompok-warga/mine`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaToken}`,
        },
        body: JSON.stringify({ picUserId: andi.id }),
      });
      expect(badPic.status).toBe(422);

      // MABA cannot self-edit -> 403
      const asMaba = await fetch(`${baseUrl}/api/v1/kelompok-warga/mine`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${mabaToken}`,
        },
        body: JSON.stringify({ rules: "x" }),
      });
      expect(asMaba.status).toBe(403);

      // Valid edit -> 200, name unchanged
      const ok = await fetch(`${baseUrl}/api/v1/kelompok-warga/mine`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${wargaToken}`,
        },
        body: JSON.stringify({
          kontakPic: "wa.me/628111",
          rules: "Rules baru",
          deskripsi: "Deskripsi baru",
        }),
      });
      expect(ok.status).toBe(200);
      const okBody = (await ok.json()).data;
      expect(okBody.namaKelompok).toBe("Kelompok B");
      expect(okBody.kontakPic).toBe("wa.me/628111");
      expect(okBody.rules).toBe("Rules baru");
    } finally {
      await prisma.kelompokWarga.update({
        where: { id: kb.id },
        data: original,
      });
    }
  });
});
