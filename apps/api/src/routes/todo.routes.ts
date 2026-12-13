import { Role } from "@prisma/client";
import { Router } from "express";
import { getTodoList } from "../controllers/todo.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

export const todoRouter = Router();

todoRouter.use(requireAuth, requireRole(Role.MABA, Role.WARGA));

todoRouter.get("/", asyncHandler(getTodoList));
