import type { Request, Response } from "express";
import { sendSuccess } from "../lib/http";
import { listUserTodo } from "../services/todo.service";

export async function getTodoList(req: Request, res: Response) {
  const data = await listUserTodo(req.user!.id, req.user!.role);
  return sendSuccess(res, data, "OK");
}
