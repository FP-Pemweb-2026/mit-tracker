import { Suspense } from "react";
import { MabaPermintaanManager } from "@/components/maba/maba-permintaan-manager";

export default function MabaPermintaanPage() {
  return (
    <Suspense fallback={null}>
      <MabaPermintaanManager />
    </Suspense>
  );
}
