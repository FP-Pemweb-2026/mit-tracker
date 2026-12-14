import { Role } from "@prisma/client";
import { Router } from "express";
import {
  getMabaDirectoryHandler,
  getMabaJadwalList,
} from "../controllers/maba-jadwal.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const mabaJadwalRouter = Router();

mabaJadwalRouter.use(requireAuth, requireRole(Role.MABA));

mabaJadwalRouter.get("/", asyncHandler(getMabaJadwalList));
mabaJadwalRouter.get("/directory", asyncHandler(getMabaDirectoryHandler));
