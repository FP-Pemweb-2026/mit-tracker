import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getWargaJadwalList,
  patchWargaJadwal,
  postWargaJadwal,
  removeWargaJadwal,
} from "../controllers/warga-jadwal.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const wargaJadwalRouter = Router();

wargaJadwalRouter.use(requireAuth, requireRole(Role.WARGA));

wargaJadwalRouter.get("/", asyncHandler(getWargaJadwalList));
wargaJadwalRouter.post("/", asyncHandler(postWargaJadwal));
wargaJadwalRouter.patch("/:id", asyncHandler(patchWargaJadwal));
wargaJadwalRouter.delete("/:id", asyncHandler(removeWargaJadwal));
