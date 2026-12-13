import { apiClient } from "@/lib/api-client";
import type { TodoItem } from "@/types/todo";

export const todoApi = {
  list(): Promise<TodoItem[]> {
    return apiClient.get<TodoItem[]>("/todo");
  },
};
