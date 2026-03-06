import dotenv from "dotenv";

dotenv.config();

function parseRedisUrl(redisUrlRaw) {
  if (!redisUrlRaw) {
    return { redisRestUrl: "", redisRestToken: "" };
  }
  try {
    const parsed = new URL(redisUrlRaw);
    const host = parsed.hostname;
    const token = decodeURIComponent(parsed.password || "");
    return {
      redisRestUrl: host ? `https://${host}` : "",
      redisRestToken: token
    };
  } catch {
    return { redisRestUrl: "", redisRestToken: "" };
  }
}

const redisUrlRaw = process.env.REDIS_URL || "";
const parsedRedis = parseRedisUrl(redisUrlRaw);

export const config = {
  port: Number(process.env.PORT || 3000),
  redisUrlRaw,
  redisRestUrl: parsedRedis.redisRestUrl,
  redisRestToken: parsedRedis.redisRestToken,
  defaultEventId: process.env.DEFAULT_EVENT_ID || "concert-2026",
  defaultTotalSeats: Number(process.env.DEFAULT_TOTAL_SEATS || 100),
  lockTtlSeconds: Number(process.env.LOCK_TTL_SECONDS || 30)
};

export function assertConfig() {
  if (!config.redisUrlRaw) {
    throw new Error("Missing REDIS_URL");
  }
  if (!config.redisRestUrl || !config.redisRestToken) {
    throw new Error("Invalid REDIS_URL format");
  }
  if (!Number.isInteger(config.defaultTotalSeats) || config.defaultTotalSeats <= 0) {
    throw new Error("DEFAULT_TOTAL_SEATS must be a positive integer");
  }
  if (!Number.isFinite(config.lockTtlSeconds) || config.lockTtlSeconds <= 0) {
    throw new Error("LOCK_TTL_SECONDS must be > 0");
  }
}
