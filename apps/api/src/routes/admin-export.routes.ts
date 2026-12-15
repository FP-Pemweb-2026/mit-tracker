import { Role } from "@prisma/client";
import { Router } from "express";
import { getExportMaba, getExportWarga } from "../controllers/admin-export.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const adminExportRouter = Router();

adminExportRouter.use(requireAuth, requireRole(Role.ADMIN));

adminExportRouter.get("/maba", asyncHandler(getExportMaba));
adminExportRouter.get("/warga", asyncHandler(getExportWarga));
