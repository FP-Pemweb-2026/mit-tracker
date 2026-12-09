import ExcelJS from "exceljs";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(value: unknown): string {
  const safe = sanitizeSpreadsheetValue(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export async function buildXlsxBuffer(
  sheetName: string,
  headers: string[],
  rows: unknown[][]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);

  sheet.addRow(headers);
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };

  for (const row of rows) {
    sheet.addRow(
      row.map((cell) => {
        if (typeof cell === "number" || typeof cell === "boolean") return cell;
        return sanitizeSpreadsheetValue(cell);
      })
    );
  }

  sheet.columns.forEach((col, idx) => {
    const headerLen = headers[idx]?.length ?? 12;
    col.width = Math.max(headerLen + 4, 14);
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
