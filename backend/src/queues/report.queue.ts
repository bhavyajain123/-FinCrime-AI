import {Queue} from "bullmq";
import {redis} from "../config/redis.js";
import {queueDefaults} from "./queue.options.js";

export type ReportJobType =| "transactions"| "fraud"| "aml"| "audit";

export interface ReportJobPayload {
  reportType: ReportJobType;
  requestedBy: string;
  filters: {
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
    type?: string;
    status?: string;
    riskLevel?: string;
    action?: string;
    entityType?: string;
  };
}

export const reportQueue = new Queue<ReportJobPayload>(
  "reports",
  {
    connection: redis,
    defaultJobOptions: queueDefaults,
  }
);