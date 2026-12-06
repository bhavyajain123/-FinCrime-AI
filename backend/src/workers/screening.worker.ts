import {Worker} from "bullmq";
import {Types} from "mongoose";

import {redis} from "../config/redis.js";
import Customer from "../modules/customers/Customer.model.js";
import Account from "../modules/accounts/Account.model.js";
import Transaction from "../modules/transactions/Transaction.model.js";
import AMLReview from "../modules/aml/AMLReview.model.js";
import Alert from "../modules/alerts/Alert.model.js";
import User from "../modules/users/User.model.js";

import type {ScreeningJobPayload} from "../queues/screening.queue.js";
import {logger} from "../utils/logger.js";

export const screeningWorker = new Worker<ScreeningJobPayload>(
  "screening",
  async (job) => {
    const {
      customerId,
      initiatedBy,
      alertId,
      transactionIds,
    } = job.data;

    logger.info("Customer screening started", {
      jobId: job.id,
      customerId,
    });

    if (
      !Types.ObjectId.isValid(customerId) ||
      !Types.ObjectId.isValid(initiatedBy)
    ) {
      throw new Error("Invalid customer or initiating user ID");
    }

    const [customer, user, alert] = await Promise.all([
      Customer.findById(customerId).lean(),
      User.findOne({
        _id: initiatedBy,
        isActive: true,
      }).select("_id").lean(),
      alertId
        ? Alert.findById(alertId).select("_id alertNumber").lean()
        : Promise.resolve(null),
    ]);

    if (!customer) {
      throw new Error("Customer not found");
    }

    if (!user) {
      throw new Error("Active initiating user not found");
    }

    if (alertId && !alert) {
      throw new Error("Related alert not found");
    }

    const accounts = await Account.find({
      customer: customer._id,
    })
      .select("_id accountNumber status")
      .lean();

    const accountIds = accounts.map((account) => account._id);

    const accountFilter = {
      $or: [
        { sourceAccount: { $in: accountIds } },
        { destinationAccount: { $in: accountIds } },
      ],
    };

    let transactions;

    if (transactionIds?.length) {
      const uniqueIds = [...new Set(transactionIds)];

      if (!uniqueIds.every((id) => Types.ObjectId.isValid(id))) {
        throw new Error("One or more transaction IDs are invalid");
      }

      transactions = await Transaction.find({
        _id: {
          $in: uniqueIds.map((id) => new Types.ObjectId(id)),
        },
        ...accountFilter,
      })
        .select("transactionReference type amountMinor currency createdAt")
        .sort({ createdAt: -1 })
        .lean();

      if (transactions.length !== uniqueIds.length) {
        throw new Error(
          "One or more transactions do not belong to this customer"
        );
      }
    } else if (accountIds.length) {
      const last24Hours = new Date(
        Date.now() - 24 * 60 * 60 * 1000
      );

      transactions = await Transaction.find({
        ...accountFilter,
        createdAt: { $gte: last24Hours },
      })
        .select("transactionReference type amountMinor currency createdAt")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
    } else {
      transactions = [];
    }

    const activeReviews = await AMLReview.find({
      customer: customer._id,
      status: {
        $in: ["open", "under_review", "escalated"],
      },
    })
      .select("reviewNumber riskLevel status")
      .lean();

    const findings: {
      code: string;
      description: string;
      severity: "medium" | "high" | "critical";
    }[] = [];

    if (customer.riskLevel === "critical") {
      findings.push({
        code: "CRITICAL_CUSTOMER_RISK",
        description: "Customer has a critical risk classification",
        severity: "critical",
      });
    } else if (customer.riskLevel === "high") {
      findings.push({
        code: "HIGH_CUSTOMER_RISK",
        description: "Customer has a high risk classification",
        severity: "high",
      });
    }

    if (customer.kycStatus !== "verified") {
      findings.push({
        code: "KYC_NOT_VERIFIED",
        description: `Customer KYC status is ${customer.kycStatus}`,
        severity: customer.kycStatus === "rejected" ? "high" : "medium",
      });
    }

    const inactiveAccounts = accounts.filter(
      (account) => account.status !== "active"
    );

    if (inactiveAccounts.length) {
      findings.push({
        code: "INACTIVE_ACCOUNTS",
        description: `${inactiveAccounts.length} customer account(s) are frozen or closed`,
        severity: "medium",
      });
    }

    if (activeReviews.length) {
      findings.push({
        code: "EXISTING_AML_REVIEWS",
        description: `${activeReviews.length} active AML review(s) already exist`,
        severity: "high",
      });
    }

    const result = {
      customerId: customer._id.toString(),
      customerCode: customer.customerCode,
      customerRiskLevel: customer.riskLevel,
      kycStatus: customer.kycStatus,
      accountCount: accounts.length,
      recentTransactionCount: transactions.length,
      activeAMLReviewCount: activeReviews.length,
      relatedAlertId: alert?._id.toString(),
      status: findings.length ? "review_required" : "clear",
      findings,
      screenedAt: new Date().toISOString(),
    };

    logger.info("Customer screening completed", {
      jobId: job.id,
      customerId,
      status: result.status,
      findingCount: findings.length,
    });

    return result;
  },
  {
    connection: redis,
    concurrency: 3,
  }
);

screeningWorker.on("failed", (job, error) => {
  logger.error("Screening worker job failed", {
    jobId: job?.id,
    error,
  });
});

screeningWorker.on("error", (error) => {
  logger.error("Screening worker error", { error });
});