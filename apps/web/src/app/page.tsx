import { RoleRedirect } from "@/components/auth/route-guard";

export default function HomePage() {
  return <RoleRedirect />;
}
