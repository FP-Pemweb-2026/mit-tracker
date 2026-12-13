import { Router } from "express";
import { adminExportRouter } from "./admin-export.routes";
import { adminReportingRouter } from "./admin-reporting.routes";
import { adminUsersRouter } from "./admin-users.routes";
import { aturanMitAdminRouter, aturanMitPublicRouter } from "./aturan-mit.routes";
import { authRouter } from "./auth.routes";
import {
  kelompokWargaAdminRouter,
  kelompokWargaPublicRouter,
} from "./kelompok-warga.routes";
import { mabaDashboardRouter } from "./maba-dashboard.routes";
import { mabaJadwalRouter } from "./maba-jadwal.routes";
import { mabaPermintaanRouter } from "./maba-permintaan.routes";
import { mingguAdminRouter, mingguPublicRouter } from "./minggu.routes";
import { notificationsRouter } from "./notifications.routes";
import {
  thresholdAngkatanAdminRouter,
  thresholdAngkatanPublicRouter,
} from "./threshold-angkatan.routes";
import { todoRouter } from "./todo.routes";
import { wargaJadwalRouter } from "./warga-jadwal.routes";
import { wargaPermintaanRouter } from "./warga-permintaan.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/aturan", aturanMitPublicRouter);
apiRouter.use("/admin/aturan", aturanMitAdminRouter);
apiRouter.use("/threshold-angkatan", thresholdAngkatanPublicRouter);
apiRouter.use("/admin/threshold-angkatan", thresholdAngkatanAdminRouter);
apiRouter.use("/kelompok-warga", kelompokWargaPublicRouter);
apiRouter.use("/admin/kelompok-warga", kelompokWargaAdminRouter);
apiRouter.use("/minggu", mingguPublicRouter);
apiRouter.use("/admin/minggu", mingguAdminRouter);
apiRouter.use("/admin/export", adminExportRouter);
apiRouter.use("/admin/users", adminUsersRouter);
apiRouter.use("/admin", adminReportingRouter);
apiRouter.use("/warga/ketersediaan", wargaJadwalRouter);
apiRouter.use("/warga/jadwal", wargaJadwalRouter);
apiRouter.use("/warga/permintaan", wargaPermintaanRouter);
apiRouter.use("/maba/ketersediaan", mabaJadwalRouter);
apiRouter.use("/maba/jadwal", mabaJadwalRouter);
apiRouter.use("/maba/permintaan", mabaPermintaanRouter);
apiRouter.use("/maba", mabaDashboardRouter);
apiRouter.use("/todo", todoRouter);
apiRouter.use("/notifications", notificationsRouter);
