import mongoose from "mongoose";
import { QueueEvents } from "bullmq";

import { connectDatabase } from "../src/config/database.js";
import { redis } from "../src/config/redis.js";
import { fraudQueue } from "../src/queues/fraud.queue.js";

import Transaction from "../src/modules/transactions/Transaction.model.js";
import FraudAssessment from "../src/modules/fraud/FraudAssessment.model.js";

const transactionId = "6b1151f32a8937ee33a79c90";

async function main() {
  let events: QueueEvents | undefined;

  try {
    const healthResponse = await fetch("http://127.0.0.1:8000/health");

    if (!healthResponse.ok) {
      throw new Error("AI Service health check failed");
    }

    console.log("AI SERVICE: PASS");

    await connectDatabase();

    const transaction = await Transaction.findById(transactionId);

    if (!transaction) {
      throw new Error("Existing transaction not found");
    }

    const before = await FraudAssessment.findOne({
      transaction: transactionId,
    }).lean();

    if (!before) {
      throw new Error("Existing fraud assessment not found");
    }

    const previousRiskScore = before.riskScore;
    const previousRiskLevel = before.riskLevel;

    console.log("Existing transaction:", transaction.transactionReference);
    console.log("Previous rules score:", previousRiskScore);
    console.log("Previous risk level:", previousRiskLevel);

    events = new QueueEvents("fraud", {
      connection: redis.duplicate(),
    });

    await events.waitUntilReady();

    const job = await fraudQueue.add(
      "assess-transaction",
      {
        transactionId,
        actorId: transaction.initiatedBy.toString(),
      },
      {
        jobId: `ai-integration-regression-${Date.now()}`,
      }
    );

    console.log("Fraud job queued:", job.id);

    const jobResult = await job.waitUntilFinished(events, 60000);

    console.log("\nWORKER RESULT:");
    console.log(JSON.stringify(jobResult, null, 2));

    const updated = await FraudAssessment.findOne({
      transaction: transactionId,
    }).lean();

    if (!updated) {
      throw new Error("Updated fraud assessment not found");
    }

    console.log("\nAI ANALYSIS:");
    console.log(JSON.stringify(updated.aiAnalysis, null, 2));

    console.log("\nRULES ASSESSMENT CHECK:");
    console.log("Previous score:", previousRiskScore);
    console.log("Current score:", updated.riskScore);
    console.log("Previous level:", previousRiskLevel);
    console.log("Current level:", updated.riskLevel);

    if (
      updated.riskScore !== previousRiskScore ||
      updated.riskLevel !== previousRiskLevel
    ) {
      throw new Error("Rules-based assessment unexpectedly changed");
    }

    if (updated.aiAnalysis?.status !== "completed") {
      throw new Error(
        `AI analysis was not completed: ${updated.aiAnalysis?.status ?? "missing"}`
      );
    }

    if (
      updated.aiAnalysis.fraudProbability === undefined ||
      updated.aiAnalysis.amlProbability === undefined ||
      updated.aiAnalysis.anomalyScore === undefined
    ) {
      throw new Error("One or more AI prediction results are missing");
    }

    console.log("\nAI BACKEND INTEGRATION: PASS");
    console.log("RULES SCORE PRESERVED: PASS");
    console.log("ALL THREE AI PREDICTIONS: PASS");
  } finally {
    if (events) {
      await events.close();
    }

    await fraudQueue.close();
    await redis.quit();
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("\nAI INTEGRATION TEST FAILED:", error);
  process.exitCode = 1;
});
