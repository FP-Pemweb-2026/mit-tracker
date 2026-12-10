import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/route-guard";

export default function WargaLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute allowedRoles={["WARGA"]}>{children}</ProtectedRoute>;
}
