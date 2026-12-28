import { env } from "./env.js";

export const allowedOrigins: (string | RegExp)[] = [
  ...env.CLIENT_URL.split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  "https://fin-crime-ai-seven.vercel.app",
  // Every Vercel deployment gets its own URL; accept all of this account's.
  /^https:\/\/[a-z0-9-]+-bhavy1907-7852s-projects\.vercel\.app$/,
];
