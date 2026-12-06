import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  AI_SERVICE_URL: z.string().url().default("http://127.0.0.1:8000"),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("1d"),
  REDIS_HOST: z.string().optional(),
REDIS_PORT: z.coerce.number().int().positive().default(6379),
REDIS_USERNAME: z.string().default("default"),
REDIS_PASSWORD: z.string().optional(),
FIREBASE_PROJECT_ID: z.string().min(1),
FIREBASE_CLIENT_EMAIL: z.string().email(),
FIREBASE_PRIVATE_KEY: z.string().min(1),
REDIS_TLS: z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Environment validation failed:", result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;