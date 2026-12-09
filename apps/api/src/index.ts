import { createApp } from "./app";
import { prisma } from "./lib/prisma";
import { redis } from "./lib/redis";

const app = createApp();
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);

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
