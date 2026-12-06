import {Worker} from "bullmq";
import {Types} from "mongoose";
import { emitAlertCreated } from "../sockets/alert.socket.js";
import {redis} from "../config/redis.js";
import Alert from "../modules/alerts/Alert.model.js";
import FraudAssessment from "../modules/fraud/FraudAssessment.model.js";
import Transaction from "../modules/transactions/Transaction.model.js";
import User from "../modules/users/User.model.js";
import {createNotification} from "../modules/notifications/notification.service.js";

import type {AlertJobPayload} from "../queues/alert.queue.js";
import {logger} from "../utils/logger.js";

export const alertWorker = new Worker<AlertJobPayload>(
  "alerts",
  async (job) =>{
    const { transactionId, assessmentId, actorId } = job.data;

    logger.info("Alert creation job started", {jobId: job.id,transactionId,});
    const [transaction, assessment] = await Promise.all([
      Transaction.findById(transactionId),
      FraudAssessment.findById(assessmentId),
    ]);

    if (!transaction || !assessment) {
      throw new Error("Transaction or fraud assessment not found");
    }

    if (!["high", "critical"].includes(assessment.riskLevel)) {
      return {created: false,reason: "Assessment does not meet alert threshold",};
    }

  
    const existingAlert = await Alert.findOne({
      category: "fraud",
      sourceType: "transaction",
      sourceId: transaction._id,
    });

    if (existingAlert) {
      return {
        created: false,
        alertId: existingAlert._id.toString(),
        reason: "Fraud alert already exists",
      };
    }

    const createdBy = actorId && Types.ObjectId.isValid(actorId)
      ? new Types.ObjectId(actorId)
      : transaction.initiatedBy;

    const severity = assessment.riskLevel;

    const alert = await Alert.create({
        alertNumber: `ALT-${Date.now()}-${Math.random()
  .toString(36)
  .slice(2, 8)
  .toUpperCase()}`,
      title: `${severity.toUpperCase()} fraud risk detected`,
      message:
        `Transaction ${transaction.transactionReference} has a ` +
        `${severity} fraud risk score of ${assessment.riskScore}.`,
      category: "fraud",
      severity,
      status: "open",
      sourceType: "transaction",
      sourceId: transaction._id,
      createdBy,
    });
emitAlertCreated({
  alertId: alert._id.toString(),
  alertNumber: alert.alertNumber,
  title: alert.title,
  severity: alert.severity,
  category: alert.category,
  status: alert.status,
});

    const users = await User.find({
      role: { $in: ["admin", "analyst"] },
      isActive: true,
      _id: { $ne: createdBy },
    })
      .select("_id")
      .lean();

    const notifications = await Promise.allSettled(
      users.map((user) =>
        createNotification({
          recipient: user._id.toString(),
          title: "New fraud alert",
          message: `Alert ${alert.alertNumber} was created for transaction ${transaction.transactionReference}.`,
          type: "alert",
          entityType: "alert",
          entityId: alert._id.toString(),
        })
      )
    );

    const notificationFailures = notifications.filter(
      (result) => result.status === "rejected"
    ).length;

    logger.info("Fraud alert created", {
      alertId: alert._id.toString(),
      transactionId,
      severity,
      notificationFailures,
    });

    return {
      created: true,
      alertId: alert._id.toString(),
      severity,
      notificationFailures,
    };
  },
  {
    connection: redis,
    concurrency: 3,
  }
);

alertWorker.on("completed", (job) => {
  logger.info("Alert worker completed job", {
    jobId: job.id,
  });
});

alertWorker.on("failed", (job, error) => {
  logger.error("Alert worker job failed", {
    jobId: job?.id,
    error,
  });
});

alertWorker.on("error", (error) => {
  logger.error("Alert worker error", { error });
});    