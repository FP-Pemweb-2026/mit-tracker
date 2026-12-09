import { Router } from "express";
import { adminReportingRouter } from "./admin-reporting.routes";
import { authRouter } from "./auth.routes";
import {
  kelompokWargaAdminRouter,
  kelompokWargaPublicRouter,
} from "./kelompok-warga.routes";
import { mingguAdminRouter, mingguPublicRouter } from "./minggu.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/kelompok-warga", kelompokWargaPublicRouter);
apiRouter.use("/admin/kelompok-warga", kelompokWargaAdminRouter);
apiRouter.use("/minggu", mingguPublicRouter);
apiRouter.use("/admin/minggu", mingguAdminRouter);
apiRouter.use("/admin", adminReportingRouter);
