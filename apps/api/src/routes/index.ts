import { Router } from "express";
import { authRouter } from "./auth.routes";
import {
  kelompokWargaAdminRouter,
  kelompokWargaPublicRouter,
} from "./kelompok-warga.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/kelompok-warga", kelompokWargaPublicRouter);
apiRouter.use("/admin/kelompok-warga", kelompokWargaAdminRouter);
