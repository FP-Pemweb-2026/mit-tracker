import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/route-guard";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute allowedRoles={["ADMIN"]}>{children}</ProtectedRoute>;
}
