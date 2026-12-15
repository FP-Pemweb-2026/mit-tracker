import { Suspense } from "react";
import { AdminReportingMabaDetailManager } from "@/components/admin/admin-reporting-maba-detail-manager";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";

export function generateStaticParams() {
  return [{ id: "1" }];
}

export default function AdminReportingMabaDetailPage() {
  return (
    <Suspense
      fallback={
        <FolderPageFrame title="DETAIL REPORTING MABA">
          <div className="space-y-4" role="status" aria-label="Memuat halaman detail Maba">
            <div className="h-36 w-full animate-pulse rounded-[16px] bg-[var(--track-bg)]" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-[14px] bg-[var(--track-bg)]"
                />
              ))}
            </div>
          </div>
        </FolderPageFrame>
      }
    >
      <AdminReportingMabaDetailManager />
    </Suspense>
  );
}
