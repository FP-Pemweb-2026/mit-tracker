import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/route-guard";

export default function ProfilLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}
