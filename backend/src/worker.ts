import mongoose from "mongoose";
import {Queue, Worker} from "bullmq";

import {connectDatabase} from "./config/database.js";
import {connectRedis, closeRedis} from "./config/redis.js";
import {logger} from "./utils/logger.js";
import {
  startScheduledJobs,
  stopScheduledJobs,
} from "./jobs/scheduled.jobs.js";


let workers: Worker[] = [];
let queues: Queue[] = [];
let isShuttingDown = false;

async function startWorkers() {
  await connectDatabase();
  await connectRedis();

  const [
    fraudModule,
    alertModule,
    reportModule,
    screeningModule,
  ] = await Promise.all([
    import("./workers/fraud.worker.js"),
    import("./workers/alert.worker.js"),
    import("./workers/report.worker.js"),
    import("./workers/screening.worker.js"),
  ]);

  workers = [
    fraudModule.fraudWorker,
    alertModule.alertWorker,
    reportModule.reportWorker,
    screeningModule.screeningWorker,
  ];

  const [
    fraudQueueModule,
    alertQueueModule,
    reportQueueModule,
    screeningQueueModule,
  ] = await Promise.all([
    import("./queues/fraud.queue.js"),
    import("./queues/alert.queue.js"),
    import("./queues/report.queue.js"),
    import("./queues/screening.queue.js"),
  ]);

  queues = [
    fraudQueueModule.fraudQueue,
    alertQueueModule.alertQueue,
    reportQueueModule.reportQueue,
    screeningQueueModule.screeningQueue,
  ];

  await Promise.all(
    workers.map((worker) => worker.waitUntilReady())
  );
  startScheduledJobs();

  logger.info("All background workers started", {
    workers: [
      "fraud",
      "alerts",
      "reports",
      "screening",
    ],
  });
}

async function shutdown(signal: string) {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info("Worker shutdown started", { signal });
stopScheduledJobs();
  await Promise.allSettled(
    workers.map((worker) => worker.close())
  );

  await Promise.allSettled(
    queues.map((queue) => queue.close())
  );

  try {
    await closeRedis();
  } catch (error) {
    logger.error("Redis shutdown failed", { error });
  }

  await mongoose.disconnect();

  logger.info("Worker process stopped");
}

process.once("SIGINT", () => {
  void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM");
});

startWorkers().catch(async (error) => {
  logger.error("Worker startup failed", { error });

  await shutdown("startup-error");

  process.exitCode = 1;
});