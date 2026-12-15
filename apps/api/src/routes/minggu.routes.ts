import { Role } from "@prisma/client";
import { Router } from "express";
import {
  deleteMingguHandler,
  getMingguList,
  patchMinggu,
  postMinggu,
} from "../controllers/minggu.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const mingguPublicRouter = Router();
export const mingguAdminRouter = Router();

// GET /api/v1/minggu (Auth: Semua Role)
mingguPublicRouter.get("/", requireAuth, asyncHandler(getMingguList));

// /api/v1/admin/minggu (Auth: ADMIN)
mingguAdminRouter.use(requireAuth, requireRole(Role.ADMIN));
mingguAdminRouter.get("/", asyncHandler(getMingguList));
mingguAdminRouter.post("/", asyncHandler(postMinggu));
mingguAdminRouter.patch("/:id", asyncHandler(patchMinggu));
mingguAdminRouter.delete("/:id", asyncHandler(deleteMingguHandler));
