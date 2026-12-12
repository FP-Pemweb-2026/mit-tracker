import type { Request, Response } from "express";
import { sendSuccess } from "../lib/http";
import { getMabaDashboard, getMabaRiwayatTtd } from "../services/maba-dashboard.service";

export async function getMabaDashboardHandler(req: Request, res: Response) {
  const data = await getMabaDashboard(req.user!.id);
  return sendSuccess(res, data, "OK");
}

export async function getMabaRiwayatTtdHandler(req: Request, res: Response) {
  const data = await getMabaRiwayatTtd(req.user!.id);
  return sendSuccess(res, data, "OK");
}
