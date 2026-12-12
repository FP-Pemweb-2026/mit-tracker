import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const instant = false;

export default function WargaLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={["WARGA"]}>
      <DashboardShell>{children}</DashboardShell>
    </ProtectedRoute>
  );
}
