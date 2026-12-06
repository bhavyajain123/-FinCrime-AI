import {Queue} from "bullmq";
import {redis} from "../config/redis.js";
import {queueDefaults} from "./queue.options.js";

export interface AlertJobPayload {
  transactionId: string;
  assessmentId: string;
  actorId?: string;
}

export const alertQueue = new Queue<AlertJobPayload>(
  "alerts",
  {
    connection: redis,
    defaultJobOptions: queueDefaults,
  }
);