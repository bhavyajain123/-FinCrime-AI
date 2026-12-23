import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";


export const createRedisConnection = () => {
  if (!env.REDIS_HOST || !env.REDIS_PASSWORD) {
    throw new Error("Redis configuration is missing in .env");
  }

  return new Redis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    username: env.REDIS_USERNAME,
    password: env.REDIS_PASSWORD,
    ...(env.REDIS_TLS ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
};

export const redis = createRedisConnection();

redis.on("error", (error) => {
  logger.error("Redis connection error", { error });
});

export const connectRedis = async () => {
  if (redis.status === "wait") {
    await redis.connect();
  }

  await redis.ping();
  logger.info("Redis connected successfully");
};

export const closeRedis = async () => {
  if (redis.status !== "end") {
    await redis.quit();
    logger.info("Redis connection closed");
  }
};