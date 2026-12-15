import { Role } from "@prisma/client";
import { Router } from "express";
import {
  deleteKelompokWargaHandler,
  getKelompokWargaList,
  getMyKelompokWargaHandler,
  patchKelompokMembers,
  patchKelompokWarga,
  patchMyKelompokWargaHandler,
  postKelompokWarga,
} from "../controllers/kelompok-warga.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const kelompokWargaPublicRouter = Router();
export const kelompokWargaAdminRouter = Router();

// /api/v1/kelompok-warga
kelompokWargaPublicRouter.get("/", requireAuth, asyncHandler(getKelompokWargaList));
kelompokWargaPublicRouter.get("/mine", requireAuth, asyncHandler(getMyKelompokWargaHandler));
kelompokWargaPublicRouter.patch(
  "/mine",
  requireAuth,
  requireRole(Role.WARGA),
  asyncHandler(patchMyKelompokWargaHandler)
);

// /api/v1/admin/kelompok-warga (Auth: ADMIN)
kelompokWargaAdminRouter.use(requireAuth, requireRole(Role.ADMIN));
kelompokWargaAdminRouter.get("/", asyncHandler(getKelompokWargaList));
kelompokWargaAdminRouter.post("/", asyncHandler(postKelompokWarga));
kelompokWargaAdminRouter.patch("/:id", asyncHandler(patchKelompokWarga));
kelompokWargaAdminRouter.delete("/:id", asyncHandler(deleteKelompokWargaHandler));
kelompokWargaAdminRouter.patch("/:id/members", asyncHandler(patchKelompokMembers));
