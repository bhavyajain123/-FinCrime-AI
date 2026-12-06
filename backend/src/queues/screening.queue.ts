import { Queue } from "bullmq";
import { redis } from "../config/redis.js";
import { queueDefaults } from "./queue.options.js";

export interface ScreeningJobPayload {
  customerId: string;
  initiatedBy: string;
  alertId?: string;
  transactionIds?: string[];
}

export const screeningQueue = new Queue<ScreeningJobPayload>(
  "screening",
  {
    connection: redis,
    defaultJobOptions: queueDefaults,
  }
);