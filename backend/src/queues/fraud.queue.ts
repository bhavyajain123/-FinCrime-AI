import {Queue} from "bullmq";
import {redis} from "../config/redis.js";
import type {FraudAssessmentJobPayload} from "../types/risk.types.js";
import {queueDefaults} from "./queue.options.js";

export const fraudQueue = new Queue<FraudAssessmentJobPayload>(
  "fraud",
  {
    connection: redis,
    defaultJobOptions: queueDefaults,
  }
);