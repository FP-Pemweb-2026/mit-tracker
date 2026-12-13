import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getMabaDashboardHandler,
  getMabaRiwayatTtdHandler,
} from "../controllers/maba-dashboard.controller";
import { getMabaDirectoryHandler } from "../controllers/maba-jadwal.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const mabaDashboardRouter = Router();

mabaDashboardRouter.use(requireAuth, requireRole(Role.MABA));

mabaDashboardRouter.get("/dashboard", asyncHandler(getMabaDashboardHandler));
mabaDashboardRouter.get("/riwayat-ttd", asyncHandler(getMabaRiwayatTtdHandler));
mabaDashboardRouter.get("/directory", asyncHandler(getMabaDirectoryHandler));
