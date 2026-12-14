import { Suspense } from "react";
import { WargaPermintaanManager } from "@/components/warga/warga-permintaan-manager";

export default function WargaPermintaanPage() {
  return (
    <Suspense fallback={null}>
      <WargaPermintaanManager />
    </Suspense>
  );
}
