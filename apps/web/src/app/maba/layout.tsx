import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const instant = false;

export default function MabaLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={["MABA"]}>
      <DashboardShell>{children}</DashboardShell>
    </ProtectedRoute>
  );
}
