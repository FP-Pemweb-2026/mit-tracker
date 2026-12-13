import { Router } from "express";
import {
  getNotificationsHandler,
  patchNotificationReadHandler,
  patchNotificationsReadAllHandler,
  streamNotificationsHandler,
} from "../controllers/notifications.controller";
import { asyncHandler } from "../lib/http";
import { requireAuth } from "../middleware/auth";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get("/", asyncHandler(getNotificationsHandler));
notificationsRouter.get("/stream", asyncHandler(streamNotificationsHandler));
// Static route /read-all registered before dynamic /:id/read
notificationsRouter.patch("/read-all", asyncHandler(patchNotificationsReadAllHandler));
notificationsRouter.patch("/:id/read", asyncHandler(patchNotificationReadHandler));
