import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { buildCsv, escapeCsvCell } from "../src/lib/csv";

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
  mabaToken = await login("budi.maba@mit.local");
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("Admin Export CSV/Excel API (#25)", () => {
  it("sanitizes CSV formula injection and special characters with UTF-8 BOM", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
    expect(escapeCsvCell('Andi, "Ketua"\nBaris2')).toBe('"Andi, ""Ketua""\nBaris2"');

    const emptyCsv = buildCsv(["Col1", "Col2"], []);
    expect(emptyCsv.startsWith("\uFEFFCol1,Col2")).toBe(true);
  });

  it("exports maba and warga reports as CSV (with BOM) and XLSX, including empty filter results", async () => {
    // Forbidden for non-admin
    const forbidden = await fetch(`${baseUrl}/api/v1/admin/export/maba`, {
      headers: { Authorization: `Bearer ${mabaToken}` },
    });
    expect(forbidden.status).toBe(403);

    // Maba CSV
    const mabaCsvRes = await fetch(`${baseUrl}/api/v1/admin/export/maba?format=csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(mabaCsvRes.status).toBe(200);
    expect(mabaCsvRes.headers.get("content-type")).toContain("text/csv");
    expect(mabaCsvRes.headers.get("content-disposition")).toContain(
      'filename="reporting-maba-minggu-1.csv"'
    );
    const mabaBytes = new Uint8Array(await mabaCsvRes.arrayBuffer());
    // UTF-8 BOM: EF BB BF
    expect(Array.from(mabaBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const mabaCsv = new TextDecoder("utf-8").decode(mabaBytes);
    expect(mabaCsv.startsWith("NIM/NRP,Nama Maba")).toBe(true);
    expect(mabaCsv).toContain("Budi Santoso");

    // Empty filter still returns valid header-only CSV (no 500)
    const emptyRes = await fetch(
      `${baseUrl}/api/v1/admin/export/maba?search=__NO_SUCH_MABA__&format=csv`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    expect(emptyRes.status).toBe(200);
    const emptyBytes = new Uint8Array(await emptyRes.arrayBuffer());
    expect(Array.from(emptyBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const emptyText = new TextDecoder("utf-8").decode(emptyBytes);
    expect(emptyText.startsWith("NIM/NRP,Nama Maba")).toBe(true);

    // Warga CSV
    const wargaCsvRes = await fetch(`${baseUrl}/api/v1/admin/export/warga?format=csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(wargaCsvRes.status).toBe(200);
    expect(wargaCsvRes.headers.get("content-disposition")).toContain(
      'filename="monitoring-warga-minggu-1.csv"'
    );
    const wargaCsv = await wargaCsvRes.text();
    expect(wargaCsv).toContain("Andi Wijaya");

    // Warga XLSX
    const wargaXlsxRes = await fetch(`${baseUrl}/api/v1/admin/export/warga?format=xlsx`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(wargaXlsxRes.status).toBe(200);
    expect(wargaXlsxRes.headers.get("content-type")).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    const xlsxBytes = new Uint8Array(await wargaXlsxRes.arrayBuffer());
    // ZIP/XLSX magic header PK\x03\x04
    expect(xlsxBytes[0]).toBe(0x50);
    expect(xlsxBytes[1]).toBe(0x4b);

    // Invalid format -> 422
    const badFmt = await fetch(`${baseUrl}/api/v1/admin/export/maba?format=pdf`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(badFmt.status).toBe(422);
  });
});
