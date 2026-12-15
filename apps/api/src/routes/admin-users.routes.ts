import { Role } from "@prisma/client";
import { Router } from "express";
import {
  deleteAdminUser,
  getAdminUsersList,
  patchAdminUser,
  postAdminUser,
  postImportAdminUsers,
} from "../controllers/admin-users.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import { handleCsvUpload } from "../middleware/upload";

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireRole(Role.ADMIN));

adminUsersRouter.get("/", asyncHandler(getAdminUsersList));
adminUsersRouter.post("/", asyncHandler(postAdminUser));
adminUsersRouter.post("/import", handleCsvUpload, asyncHandler(postImportAdminUsers));
adminUsersRouter.patch("/:id", asyncHandler(patchAdminUser));
adminUsersRouter.delete("/:id", asyncHandler(deleteAdminUser));
