import cors from "cors";
import express from "express";
import helmet from "helmet";
import { prisma } from "./lib/prisma";
import { redis } from "./lib/redis";

const app = express();
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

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

const server = app.listen(port, () => {
  console.log(`[api] listening on http://localhost:${port}`);
});

async function shutdown(signal: string) {
  console.log(`[api] received ${signal}, shutting down...`);
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
