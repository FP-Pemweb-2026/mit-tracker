import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/route-guard";

export default function MabaLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute allowedRoles={["MABA"]}>{children}</ProtectedRoute>;
}
