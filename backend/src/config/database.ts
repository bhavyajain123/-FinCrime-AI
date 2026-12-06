import mongoose from "mongoose";
import dns from "node:dns";
import { env } from "./env.js";

dns.setServers(["1.1.1.1", "8.8.8.8"]);

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI);

  console.log("MongoDB connected successfully!");
  console.log("Database:", mongoose.connection.name);
}