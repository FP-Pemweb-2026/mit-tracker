import type { Role } from "@prisma/client";
import type { Request, Response } from "express";
import { AppError, parseIntParam, sendSuccess } from "../lib/http";
import {
  createUser,
  deleteUser,
  importUsersFromCsv,
  listUsers,
  updateUser,
} from "../services/admin-users.service";
import { createUserSchema, updateUserSchema } from "../validators/admin-users.validator";
import { parseOptionalIntQuery, roleSchema } from "../validators/common.validator";

export async function getAdminUsersList(req: Request, res: Response) {
  let roleFilter: Role | undefined;
  if (typeof req.query.role === "string" && req.query.role.trim() !== "") {
    const upper = req.query.role.trim().toUpperCase();
    const parsed = roleSchema.safeParse(upper);
    if (!parsed.success) {
      throw new AppError(422, "Filter role harus ADMIN, WARGA, atau MABA", [
        { field: "role", message: "Role tidak valid" },
      ]);
    }
    roleFilter = parsed.data;
  }

  const kelompokIdFilter = parseOptionalIntQuery(
    req.query.kelompokId ?? req.query.kelompok_id,
    "kelompokId"
  );
  const angkatanFilter = parseOptionalIntQuery(req.query.angkatan, "angkatan");
  const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;

  const users = await listUsers({
    role: roleFilter,
    kelompokId: kelompokIdFilter,
    angkatan: angkatanFilter,
    search,
  });

  return sendSuccess(res, users, "OK");
}

export async function postAdminUser(req: Request, res: Response) {
  const body = createUserSchema.parse(req.body ?? {});
  const created = await createUser(body);
  return sendSuccess(res, created, "Akun pengguna berhasil dibuat", 201);
}

export async function postImportAdminUsers(req: Request, res: Response) {
  const result = await importUsersFromCsv(req.file);
  return sendSuccess(res, result, "Import CSV selesai diproses");
}

export async function patchAdminUser(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const body = updateUserSchema.parse(req.body ?? {});
  const updated = await updateUser(id, body);
  return sendSuccess(res, updated, "Akun pengguna berhasil diperbarui");
}

export async function deleteAdminUser(req: Request, res: Response) {
  const id = parseIntParam(req.params.id, "id");
  const force = req.query.force === "true" || req.query.force === "1";
  const result = await deleteUser(req.user!.id, id, force);
  return sendSuccess(res, result.data, result.message);
}
