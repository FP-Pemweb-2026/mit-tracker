import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

let server: Server;
let baseUrl = "";
let adminToken = "";
let adminId = 0;

async function login(identifier: string, password = "password123") {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  return (await res.json()).data as { accessToken: string; user: { id: number } };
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

  const auth = await login("admin@mit.local");
  adminToken = auth.accessToken;
  adminId = auth.user.id;
});

afterAll(async () => {
  await prisma.ketersediaanMingguan.deleteMany({
    where: { ownerWarga: { email: { endsWith: "@test-import.local" } } },
  });
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@test-import.local" } },
  });
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Admin Users CRUD & CSV Import API (#27 + Angkatan)", () => {
  it("supports GET/POST/PATCH/DELETE with angkatan auto-infer, duplicate 409, and history 409", async () => {
    // List with filter
    const listRes = await fetch(`${baseUrl}/api/v1/admin/users?role=WARGA&search=Andi`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.data.length).toBeGreaterThanOrEqual(1);
    expect(listBody.data[0].passwordHash).toBeUndefined();
    expect(listBody.data[0].angkatan).toBe(2022);

    // Prevent admin deleting own account -> 400
    const selfDel = await fetch(`${baseUrl}/api/v1/admin/users/${adminId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(selfDel.status).toBe(400);

    // Create new WARGA without explicit angkatan -> auto-inferred from NRP (5027249901 -> 2024)
    const kelompokA = await prisma.kelompokWarga.findUniqueOrThrow({
      where: { namaKelompok: "Kelompok A" },
    });
    const createRes = await fetch(`${baseUrl}/api/v1/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nimNrp: "5027249901",
        nama: "Test Warga Satu",
        email: "warga1@test-import.local",
        password: "password123",
        role: "WARGA",
        kelompokId: kelompokA.id,
        noKontak: "081234567890",
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;
    expect(created.angkatan).toBe(2024);

    // Duplicate email/NIM -> 409
    const dupRes = await fetch(`${baseUrl}/api/v1/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nimNrp: "5027249901",
        nama: "Dup",
        email: "other@test-import.local",
        password: "password123",
        role: "MABA",
      }),
    });
    expect(dupRes.status).toBe(409);

    // Patch -> 200 (also override angkatan)
    const patchRes = await fetch(`${baseUrl}/api/v1/admin/users/${created.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ nama: "Test Warga Updated", angkatan: 2023 }),
    });
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()).data;
    expect(patched.nama).toBe("Test Warga Updated");
    expect(patched.angkatan).toBe(2023);

    // Attach owner ketersediaan -> DELETE must reject with 409
    const minggu1 = await prisma.mingguMit.findUniqueOrThrow({ where: { nomorMinggu: 1 } });
    const keter = await prisma.ketersediaanMingguan.create({
      data: {
        ownerWargaId: created.id,
        mingguId: minggu1.id,
        updatedById: created.id,
        isAvailable: true,
      },
    });

    const delWithHistory = await fetch(`${baseUrl}/api/v1/admin/users/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delWithHistory.status).toBe(409);

    // Remove ketersediaan -> DELETE now succeeds (200)
    await prisma.ketersediaanMingguan.delete({ where: { id: keter.id } });
    const delOk = await fetch(`${baseUrl}/api/v1/admin/users/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delOk.status).toBe(200);
  });

  it("imports CSV with angkatan + partial failure reporting and validates headers/file type", async () => {
    const badForm = new FormData();
    badForm.append(
      "file",
      new File(["wrong_col,nama\n123,Foo"], "bad.csv", { type: "text/csv" })
    );
    const badRes = await fetch(`${baseUrl}/api/v1/admin/users/import`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: badForm,
    });
    expect(badRes.status).toBe(422);

    const pdfForm = new FormData();
    pdfForm.append("file", new File(["%PDF-1.4"], "doc.pdf", { type: "application/pdf" }));
    const pdfRes = await fetch(`${baseUrl}/api/v1/admin/users/import`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: pdfForm,
    });
    expect(pdfRes.status).toBe(422);

    const csvContent = [
      "nim_nrp,nama,email,role,angkatan,nama_kelompok,no_kontak,password",
      "IMP001,Warga Import 1,imp1@test-import.local,WARGA,2023,Kelompok A,0811111111,secret123",
      "IMP002,Maba Import 2,imp2@test-import.local,MABA,,,0822222222,secret123",
      "IMP003,Dup Email,imp1@test-import.local,MABA,,,0833333333,secret123",
      "IMP004,Bad Kelompok,imp4@test-import.local,WARGA,2024,Kelompok Tidak Ada,0844444444,secret123",
      "IMP005,Bad Role,imp5@test-import.local,SUPERADMIN,,,0855555555,secret123",
    ].join("\n");

    const form = new FormData();
    form.append("file", new File([csvContent], "users.csv", { type: "text/csv" }));

    const importRes = await fetch(`${baseUrl}/api/v1/admin/users/import`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    expect(importRes.status).toBe(200);
    const importBody = await importRes.json();
    expect(importBody.data.imported).toBe(2);
    expect(importBody.data.failed).toBe(3);
    expect(importBody.data.errors.map((e: { row: number }) => e.row)).toEqual([4, 5, 6]);

    const imp1 = await prisma.user.findUniqueOrThrow({
      where: { email: "imp1@test-import.local" },
    });
    expect(imp1.angkatan).toBe(2023);
  });

  it("force-deletes a user and cascades related availability history", async () => {
    const kelompokA = await prisma.kelompokWarga.findUniqueOrThrow({
      where: { namaKelompok: "Kelompok A" },
    });
    const createRes = await fetch(`${baseUrl}/api/v1/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nimNrp: "5027249902",
        nama: "Force Delete Warga",
        email: "forcedel@test-import.local",
        password: "password123",
        role: "WARGA",
        kelompokId: kelompokA.id,
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;

    const minggu1 = await prisma.mingguMit.findUniqueOrThrow({
      where: { nomorMinggu: 1 },
    });
    const keter = await prisma.ketersediaanMingguan.create({
      data: {
        ownerWargaId: created.id,
        mingguId: minggu1.id,
        updatedById: created.id,
        isAvailable: true,
      },
    });

    // Non-force delete still blocked with 409.
    const blocked = await fetch(`${baseUrl}/api/v1/admin/users/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(blocked.status).toBe(409);

    // Force delete cascades related availability and removes the user.
    const forceDel = await fetch(
      `${baseUrl}/api/v1/admin/users/${created.id}?force=true`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      }
    );
    expect(forceDel.status).toBe(200);
    expect(
      await prisma.user.findUnique({ where: { id: created.id } })
    ).toBeNull();
    expect(
      await prisma.ketersediaanMingguan.findUnique({ where: { id: keter.id } })
    ).toBeNull();
  });
});
