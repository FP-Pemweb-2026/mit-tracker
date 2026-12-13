import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getWargaDirectoryHandler,
  getWargaKetersediaanHandler,
  putWargaKetersediaanHandler,
} from "../controllers/warga-jadwal.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const wargaJadwalRouter = Router();

wargaJadwalRouter.use(requireAuth, requireRole(Role.WARGA));

wargaJadwalRouter.get("/", asyncHandler(getWargaKetersediaanHandler));
wargaJadwalRouter.put("/", asyncHandler(putWargaKetersediaanHandler));
wargaJadwalRouter.get("/directory", asyncHandler(getWargaDirectoryHandler));
