import { Role } from "@prisma/client";
import { Router } from "express";
import {
  deleteThresholdAngkatanHandler,
  getThresholdAngkatanList,
  patchThresholdAngkatan,
  postThresholdAngkatan,
} from "../controllers/threshold-angkatan.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const thresholdAngkatanPublicRouter = Router();
export const thresholdAngkatanAdminRouter = Router();

// GET /api/v1/threshold-angkatan (Auth: Semua Role)
thresholdAngkatanPublicRouter.get("/", requireAuth, asyncHandler(getThresholdAngkatanList));

// /api/v1/admin/threshold-angkatan (Auth: ADMIN)
thresholdAngkatanAdminRouter.use(requireAuth, requireRole(Role.ADMIN));
thresholdAngkatanAdminRouter.get("/", asyncHandler(getThresholdAngkatanList));
thresholdAngkatanAdminRouter.post("/", asyncHandler(postThresholdAngkatan));
thresholdAngkatanAdminRouter.patch("/:id", asyncHandler(patchThresholdAngkatan));
thresholdAngkatanAdminRouter.delete("/:id", asyncHandler(deleteThresholdAngkatanHandler));
