import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { prisma } from "./lib/prisma";
import { redis } from "./lib/redis";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { apiRouter } from "./routes";

export function createApp() {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

  app.use(helmet());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", async (_req, res) => {
    const checks = {
      postgres: "down" as "up" | "down",
      redis: "down" as "up" | "down",
    };

    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.postgres = "up";
    } catch {
      checks.postgres = "down";
    }

    try {
      if (redis.status === "wait") {
        await redis.connect();
      }
      const pong = await redis.ping();
      if (pong === "PONG") {
        checks.redis = "up";
      }
    } catch {
      checks.redis = "down";
    }

    const healthy = checks.postgres === "up" && checks.redis === "up";
    res.status(healthy ? 200 : 503).json({
      status: healthy ? "ok" : "degraded",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      services: checks,
    });
  });

  app.use("/api/v1", apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
