import cron from "node-cron";

import { runModelMonitoring } from "./model-monitoring.job.js";
import { cleanupGeneratedReports } from "./cleanup.job.js";
import { logger } from "../utils/logger.js";

type ScheduledTask = ReturnType<typeof cron.schedule>;

const scheduledTasks: ScheduledTask[] = [];

const runSafely = (
  jobName: string,
  job: () => Promise<unknown>
) => {
  return async () => {
    logger.info("Scheduled job started", { jobName });

    try {
      const result = await job();

      logger.info("Scheduled job completed", {
        jobName,
        result,
      });
    } catch (error) {
      logger.error("Scheduled job failed", {
        jobName,
        error,
      });
    }
  };
};

export const startScheduledJobs = () => {
  if (scheduledTasks.length > 0) {
    return;
  }

  const modelMonitoringTask = cron.schedule(
    "0 8 * * *",
    runSafely("model-monitoring", runModelMonitoring),
    {
      name: "fincrime-model-monitoring",
      timezone: "Asia/Kolkata",
      noOverlap: true,
    }
  );

  const cleanupTask = cron.schedule(
    "0 2 * * *",
    runSafely("report-cleanup", cleanupGeneratedReports),
    {
      name: "fincrime-report-cleanup",
      timezone: "Asia/Kolkata",
      noOverlap: true,
    }
  );

  scheduledTasks.push(modelMonitoringTask, cleanupTask);

  logger.info("Scheduled jobs initialized", {
    jobs: [
      "model-monitoring: daily at 08:00 IST",
      "report-cleanup: daily at 02:00 IST",
    ],
  });
};

export const stopScheduledJobs = () => {
  for (const task of scheduledTasks) {
    task.stop();
  }

  scheduledTasks.length = 0;

  logger.info("Scheduled jobs stopped");
};