import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getWargaPermintaanList,
  patchApproveWargaPermintaan,
  patchCancelWargaPermintaan,
  patchCompleteWargaPermintaan,
  patchRejectWargaPermintaan,
} from "../controllers/warga-permintaan.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const wargaPermintaanRouter = Router();

wargaPermintaanRouter.use(requireAuth);

wargaPermintaanRouter.get("/", requireRole(Role.WARGA), asyncHandler(getWargaPermintaanList));
wargaPermintaanRouter.patch(
  "/:id/approve",
  requireRole(Role.WARGA),
  asyncHandler(patchApproveWargaPermintaan)
);
wargaPermintaanRouter.patch(
  "/:id/reject",
  requireRole(Role.WARGA),
  asyncHandler(patchRejectWargaPermintaan)
);
wargaPermintaanRouter.patch(
  "/:id/complete",
  requireRole(Role.WARGA, Role.ADMIN),
  asyncHandler(patchCompleteWargaPermintaan)
);
wargaPermintaanRouter.patch(
  "/:id/cancel",
  requireRole(Role.WARGA),
  asyncHandler(patchCancelWargaPermintaan)
);
