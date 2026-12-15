import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getAdminMonitoringWarga,
  getAdminReportingMaba,
  getAdminReportingMabaDetail,
} from "../controllers/admin-reporting.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const adminReportingRouter = Router();

adminReportingRouter.use(requireAuth, requireRole(Role.ADMIN));

adminReportingRouter.get("/monitoring/warga", asyncHandler(getAdminMonitoringWarga));
adminReportingRouter.get("/reporting/maba", asyncHandler(getAdminReportingMaba));
adminReportingRouter.get("/reporting/maba/:id", asyncHandler(getAdminReportingMabaDetail));
