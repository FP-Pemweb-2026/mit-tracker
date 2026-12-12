import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getMabaPermintaanList,
  patchCancelMabaPermintaan,
  postMabaPermintaan,
} from "../controllers/maba-permintaan.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const mabaPermintaanRouter = Router();

mabaPermintaanRouter.use(requireAuth, requireRole(Role.MABA));

mabaPermintaanRouter.get("/", asyncHandler(getMabaPermintaanList));
mabaPermintaanRouter.post("/", asyncHandler(postMabaPermintaan));
mabaPermintaanRouter.patch("/:id/cancel", asyncHandler(patchCancelMabaPermintaan));
