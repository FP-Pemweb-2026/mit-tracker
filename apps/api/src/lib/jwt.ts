import type { Role } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { redis } from "./redis";

const DEFAULT_DEV_SECRET = "mit-tracker-dev-secret-change-in-production-32chars";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? "7d";
const BLACKLIST_PREFIX = "auth:blacklist:";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET ?? DEFAULT_DEV_SECRET;
  return new TextEncoder().encode(secret);
}

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  jti: string;
  exp: number;
  iat: number;
}

export async function signAccessToken(userId: number, role: Role): Promise<string> {
  const jti = crypto.randomUUID();
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(getJwtSecret());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, getJwtSecret(), {
    algorithms: ["HS256"],
  });

  if (
    typeof payload.sub !== "string" ||
    typeof payload.jti !== "string" ||
    typeof payload.role !== "string" ||
    typeof payload.exp !== "number"
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    sub: payload.sub,
    role: payload.role as Role,
    jti: payload.jti,
    exp: payload.exp,
    iat: typeof payload.iat === "number" ? payload.iat : 0,
  };
}

async function ensureRedisConnected(): Promise<boolean> {
  try {
    if (redis.status === "wait") {
      await redis.connect();
    }
    return redis.status === "ready" || redis.status === "connect";
  } catch (err) {
    console.warn("[auth] Redis unavailable:", err instanceof Error ? err.message : String(err));
    return false;
  }
}

export async function blacklistToken(jti: string, exp: number): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = Math.max(exp - nowSec, 1);

  try {
    const ready = await ensureRedisConnected();
    if (!ready) return;
    await redis.set(`${BLACKLIST_PREFIX}${jti}`, "1", "EX", ttlSec);
  } catch (err) {
    console.warn(
      "[auth] Failed to blacklist token in Redis:",
      err instanceof Error ? err.message : String(err)
    );
  }
}

export async function isTokenBlacklisted(jti: string): Promise<boolean> {
  try {
    const ready = await ensureRedisConnected();
    if (!ready) return false;
    const val = await redis.get(`${BLACKLIST_PREFIX}${jti}`);
    return val !== null;
  } catch (err) {
    console.warn(
      "[auth] Failed to check token blacklist in Redis (graceful fallback):",
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}
