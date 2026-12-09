import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import express from "express";
import { createApp } from "../src/app";
import { requireAuth, requireRole } from "../src/middleware/auth";
import { errorHandler } from "../src/middleware/error-handler";

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  const root = express();
  root.get("/api/v1/_test-admin-only", requireAuth, requireRole("ADMIN"), (_req, res) => {
    res.json({ success: true, message: "OK", data: { ok: true } });
  });
  root.use(createApp());
  root.use(errorHandler);

  await new Promise<void>((resolve) => {
    server = root.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Auth API & RBAC (#2)", () => {
  it("logs in with email (case-insensitive & trimmed) and NIM/NRP", async () => {
    const resEmail = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "  ANDI.WARGA@MIT.LOCAL  ", password: "password123" }),
    });
    expect(resEmail.status).toBe(200);
    const bodyEmail = await resEmail.json();
    expect(bodyEmail.success).toBe(true);
    expect(bodyEmail.data.accessToken).toBeTruthy();
    expect(bodyEmail.data.user.role).toBe("WARGA");

    const resNim = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "5025251001", password: "password123" }),
    });
    expect(resNim.status).toBe(200);
    const bodyNim = await resNim.json();
    expect(bodyNim.data.user.role).toBe("MABA");
  });

  it("returns identical generic 401 for nonexistent user and wrong password", async () => {
    const r1 = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "notfound@mit.local", password: "password123" }),
    });
    const r2 = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "admin@mit.local", password: "wrongpassword" }),
    });
    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect((await r1.json()).message).toBe((await r2.json()).message);
  });

  it("returns 422 on validation failure", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "", password: "" }),
    });
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(Array.isArray(body.errors)).toBe(true);
  });

  it("returns profile with kelompok for WARGA on /auth/me and enforces RBAC", async () => {
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "andi.warga@mit.local", password: "password123" }),
    });
    const { accessToken } = (await loginRes.json()).data;

    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.data.kelompok).toEqual({
      id: expect.any(Number),
      namaKelompok: "Kelompok A",
    });

    const rbacRes = await fetch(`${baseUrl}/api/v1/_test-admin-only`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(rbacRes.status).toBe(403);
  });

  it("updates password with validation and blacklists token on logout", async () => {
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "dimas.maba@mit.local", password: "password123" }),
    });
    const { accessToken } = (await loginRes.json()).data;

    // Too short -> 422
    const shortRes = await fetch(`${baseUrl}/api/v1/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ currentPassword: "password123", newPassword: "short" }),
    });
    expect(shortRes.status).toBe(422);

    // Same password -> 422
    const sameRes = await fetch(`${baseUrl}/api/v1/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ currentPassword: "password123", newPassword: "password123" }),
    });
    expect(sameRes.status).toBe(422);

    // Change password -> 200
    const okRes = await fetch(`${baseUrl}/api/v1/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ currentPassword: "password123", newPassword: "newpassword123" }),
    });
    expect(okRes.status).toBe(200);

    // Restore original password
    const restoreRes = await fetch(`${baseUrl}/api/v1/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ currentPassword: "newpassword123", newPassword: "password123" }),
    });
    expect(restoreRes.status).toBe(200);

    // Logout -> blacklist in Redis
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(logoutRes.status).toBe(200);

    // Token must now be rejected with 401
    const afterLogout = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(afterLogout.status).toBe(401);
  });
});
