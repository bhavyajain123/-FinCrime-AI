
import { Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { analyzeTransaction } from "../modules/fraud/fraud.service.js";
import { alertQueue } from "../queues/alert.queue.js";
import type { FraudAssessmentJobPayload } from "../types/risk.types.js";
import { logger } from "../utils/logger.js";
import FraudAssessment from "../modules/fraud/FraudAssessment.model.js";
import Transaction from "../modules/transactions/Transaction.model.js";
import Account from "../modules/accounts/Account.model.js";
import Customer from "../modules/customers/Customer.model.js";
import { analyzeTransactionWithAI } from "../services/aiService.js";

export const fraudWorker = new Worker<FraudAssessmentJobPayload>(
  "fraud",
  async (job) => {
    const { transactionId, actorId } = job.data;

    logger.info("Fraud assessment job started", {
      jobId: job.id,
      transactionId,
    });

    const assessment =
      (await FraudAssessment.findOne({ transaction: transactionId })) ??
      (await analyzeTransaction(transactionId, actorId));

    const transaction = await Transaction.findById(transactionId).select(
      "amountMinor currency type sourceAccount destinationAccount"
    );

    if (!transaction) {
      throw new Error(`Transaction not found: ${transactionId}`);
    }

    let aiAnalysis;

    if (transaction.currency.toUpperCase() !== "INR") {
      aiAnalysis = {
        status: "unavailable" as const,
        analyzedAt: new Date(),
      };

      logger.warn("AI analysis skipped for unsupported currency", {
        transactionId,
        currency: transaction.currency,
      });
    } else {
      const accountId =
        transaction.sourceAccount ?? transaction.destinationAccount;

      const account = accountId
        ? await Account.findById(accountId).select("customer")
        : null;

      const customer = account
        ? await Customer.findById(account.customer).select("country")
        : null;

      const countryValue = customer?.country?.trim().toUpperCase() ?? "";
      const country = /^[A-Z]{2}$/.test(countryValue)
        ? countryValue
        : "ZZ";

      aiAnalysis = await analyzeTransactionWithAI({
        transaction_id: transactionId,
        amount: transaction.amountMinor / 100,
        transaction_type: transaction.type,
        channel: "unknown",
        country,
      });
    }

    logger.info("AI analysis received", {
      transactionId,
      status: aiAnalysis.status,
      fraudExplanation: Boolean(aiAnalysis.fraudExplanation),
      amlExplanation: Boolean(aiAnalysis.amlExplanation),
      fraudFactors: aiAnalysis.fraudExplanation?.top_factors?.length ?? 0,
      amlFactors: aiAnalysis.amlExplanation?.top_factors?.length ?? 0,
    });

    const updateResult = await FraudAssessment.updateOne(
      { transaction: transactionId },
      { $set: { aiAnalysis } }
    );

    logger.info("AI analysis saved", {
      transactionId,
      matchedCount: updateResult.matchedCount,
      modifiedCount: updateResult.modifiedCount,
    });

    let alertQueued = false;

    if (
      assessment.riskLevel === "high" ||
      assessment.riskLevel === "critical"
    ) {
      await alertQueue.add(
        "create-fraud-alert",
        {
          transactionId,
          assessmentId: assessment._id.toString(),
          actorId,
        },
        {
          jobId: `fraud-alert-${transactionId}`,
        }
      );

      alertQueued = true;
    }

    logger.info("Fraud assessment job completed", {
      transactionId,
      riskScore: assessment.riskScore,
      riskLevel: assessment.riskLevel,
      alertQueued,
    });

    return {
      transactionId,
      assessmentId: assessment._id.toString(),
      riskScore: assessment.riskScore,
      riskLevel: assessment.riskLevel,
      aiAnalysis,
      alertQueued,
    };
  },
  {
    connection: redis,
    concurrency: 5,
  }
);

fraudWorker.on("completed", (job) => {
  logger.info("Fraud worker completed job", {
    jobId: job.id,
  });
});

fraudWorker.on("failed", (job, error) => {
  logger.error("Fraud worker job failed", {
    jobId: job?.id,
    error,
  });
});

fraudWorker.on("error", (error) => {
  logger.error("Fraud worker error", { error });
});
