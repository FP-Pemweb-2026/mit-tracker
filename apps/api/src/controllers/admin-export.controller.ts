import type { Request, Response } from "express";
import {
  buildMabaExportFile,
  buildWargaExportFile,
} from "../services/admin-export.service";
import {
  parseExportFormat,
  parseOptionalBoolQuery,
  parseOptionalIntQuery,
  parseOptionalWargaStatus,
} from "../validators/common.validator";

export async function getExportMaba(req: Request, res: Response) {
  const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");
  const memenuhiMinggu = parseOptionalBoolQuery(
    req.query.memenuhiMinggu ?? req.query.status_mingguan,
    "memenuhiMinggu"
  );
  const memenuhiThreshold = parseOptionalBoolQuery(
    req.query.memenuhiThreshold ?? req.query.memenuhiKomposisi,
    "memenuhiThreshold"
  );
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const format = parseExportFormat(req.query.format);

  const file = await buildMabaExportFile(
    {
      mingguId,
      memenuhiMinggu,
      memenuhiThreshold,
      search,
    },
    format
  );

  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  return res.status(200).send(file.body);
}

export async function getExportWarga(req: Request, res: Response) {
  const mingguId = parseOptionalIntQuery(req.query.mingguId ?? req.query.minggu_id, "mingguId");
  const kelompokId = parseOptionalIntQuery(
    req.query.kelompokId ?? req.query.kelompok_id,
    "kelompokId"
  );
  const angkatan = parseOptionalIntQuery(req.query.angkatan, "angkatan");
  const status = parseOptionalWargaStatus(req.query.status ?? req.query.status_buka);
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const format = parseExportFormat(req.query.format);

  const file = await buildWargaExportFile(
    {
      mingguId,
      kelompokId,
      angkatan,
      status,
      search,
    },
    format
  );

  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  return res.status(200).send(file.body);
}
