import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getAturanMitHandler,
  patchAturanMitHandler,
} from "../controllers/aturan-mit.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const aturanMitPublicRouter = Router();
export const aturanMitAdminRouter = Router();

// GET /api/v1/aturan (Auth: semua role)
aturanMitPublicRouter.get("/", requireAuth, asyncHandler(getAturanMitHandler));

// PATCH /api/v1/admin/aturan (Auth: ADMIN)
aturanMitAdminRouter.patch(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(patchAturanMitHandler)
);
