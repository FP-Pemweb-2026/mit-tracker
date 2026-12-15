import { Role } from "@prisma/client";
import { Router } from "express";
import {
  deleteSignature,
  getMe,
  patchPassword,
  postLogin,
  postLogout,
  putSignature,
} from "../controllers/auth.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const authRouter = Router();

authRouter.post("/login", asyncHandler(postLogin));
authRouter.post("/logout", requireAuth, asyncHandler(postLogout));
authRouter.get("/me", requireAuth, asyncHandler(getMe));
authRouter.patch("/password", requireAuth, asyncHandler(patchPassword));
authRouter.put("/signature", requireAuth, requireRole(Role.WARGA), asyncHandler(putSignature));
authRouter.delete(
  "/signature",
  requireAuth,
  requireRole(Role.WARGA),
  asyncHandler(deleteSignature)
);
