import type { Request, Response } from "express";
import { sendSuccess } from "../lib/http";
import {
  changeUserPassword,
  deleteUserSignature,
  getCurrentUser,
  loginUser,
  logoutUser,
  updateUserSignature,
} from "../services/auth.service";
import {
  changePasswordSchema,
  loginSchema,
  updateSignatureSchema,
} from "../validators/auth.validator";

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export async function postLogin(req: Request, res: Response) {
  const input = loginSchema.parse(req.body ?? {});
  const data = await loginUser(input);

  res.cookie("accessToken", data.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/",
  });

  return sendSuccess(res, data, "Login berhasil");
}

export async function postLogout(req: Request, res: Response) {
  await logoutUser(req.authToken);

  res.clearCookie("accessToken", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  return sendSuccess(res, null, "Logged out");
}

export async function getMe(req: Request, res: Response) {
  const user = await getCurrentUser(req.user!.id);
  return sendSuccess(res, user, "OK");
}

export async function patchPassword(req: Request, res: Response) {
  const input = changePasswordSchema.parse(req.body ?? {});
  await changeUserPassword(req.user!.id, input);
  return sendSuccess(res, null, "Password updated");
}

export async function putSignature(req: Request, res: Response) {
  const body = updateSignatureSchema.parse(req.body ?? {});
  const updated = await updateUserSignature(req.user!.id, body.ttdDigitalUrl);
  return sendSuccess(res, updated, "Tanda tangan default berhasil disimpan");
}

export async function deleteSignature(req: Request, res: Response) {
  const data = await deleteUserSignature(req.user!.id);
  return sendSuccess(res, data, "Tanda tangan tersimpan berhasil dihapus");
}
