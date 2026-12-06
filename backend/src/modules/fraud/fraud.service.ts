
import mongoose from "mongoose";
import AuditLog from "../audit/AuditLog.model.js";
import Transaction from "../transactions/Transaction.model.js";
import Account from "../accounts/Account.model.js";
import FraudAssessment, {type FraudRiskLevel,type FraudRecommendation,type IFraudFactor} from "./FraudAssessment.model.js";

import {ApiError} from "../../utils/ApiError.js";

const scoreTransaction = (
  transaction: {
    type: string;
    amountMinor: number;
  },
  recentCount: number,
  accountAgeHours: number
) => {
  const factors: IFraudFactor[] = [];
  const amount = transaction.amountMinor;


  if (amount >= 10_000_000) {
    factors.push({
      code: "VERY_HIGH_AMOUNT",
      description: "Transaction amount is ₹1,00,000 or above",
      points: 30
    });
  } else if (amount >= 5_000_000) {
    factors.push({
      code: "HIGH_AMOUNT",
      description: "Transaction amount is ₹50,000 or above",
      points: 20
    });
  } else if (amount >= 1_000_000) {
    factors.push({
      code: "ELEVATED_AMOUNT",
      description: "Transaction amount is ₹10,000 or above",
      points: 10
    });
  }


  if (recentCount >= 8) {
    factors.push({
      code: "HIGH_TRANSACTION_VELOCITY",
      description: "8 or more transactions detected in 10 minutes",
      points: 30
    });
  } else if (recentCount >= 5) {
    factors.push({
      code: "ELEVATED_TRANSACTION_VELOCITY",
      description: "5 or more transactions detected in 10 minutes",
      points: 15
    });
  }

  if (accountAgeHours < 24 && accountAgeHours >= 0) {
    factors.push({
      code: "NEW_ACCOUNT_ACTIVITY",
      description: "Transaction originated from an account less than 24 hours old",
      points: 10
    });
  }


  if (
    transaction.type === "transfer" &&
    amount >= 2_500_000
  ) {
    factors.push({
      code: "LARGE_TRANSFER",
      description: "Transfer amount is ₹25,000 or above",
      points: 15
    });
  }

  const riskScore = Math.min(
    factors.reduce((total, factor) => total + factor.points, 0),
    100
  );

  let riskLevel: FraudRiskLevel;
  let recommendation: FraudRecommendation;

  if (riskScore >= 75) {
    riskLevel = "critical";
    recommendation = "escalate";
  } else if (riskScore >= 50) {
    riskLevel = "high";
    recommendation = "review";
  } else if (riskScore >= 25) {
    riskLevel = "medium";
    recommendation = "monitor";
  } else {riskLevel = "low";recommendation = "monitor";}

  return {
    riskScore,
    riskLevel,
    recommendation,
    factors
  };
};

export const analyzeTransaction = async (
  transactionId: string,
  actorId?: string
) => {
  if (!mongoose.isValidObjectId(transactionId)) {
    throw new ApiError(400, "Invalid transaction ID");
  }

  const transaction = await Transaction.findById(transactionId);

  if (!transaction) {
    throw new ApiError(404, "Transaction not found");
  }

 
  const accountId =
    transaction.sourceAccount ??
    transaction.destinationAccount;

  if (!accountId) {
    throw new ApiError(
      400,
      "Transaction does not have an associated account"
    );
  }

  const account = await Account.findById(accountId);

  if (!account) {
    throw new ApiError(404, "Associated account not found");
  }

  const now = new Date();
  const tenMinutesAgo = new Date(
    now.getTime() - 10 * 60 * 1000
  );

 
  const recentCount = await Transaction.countDocuments({
    $or: [
      { sourceAccount: account._id },
      { destinationAccount: account._id }
    ],
    createdAt: {
      $gte: tenMinutesAgo
    }
  });

  const accountCreatedAt = account.get("createdAt") as
    | Date
    | undefined;

  const accountAgeHours = accountCreatedAt
    ? (now.getTime() - accountCreatedAt.getTime()) /
      (1000 * 60 * 60)
    : 24;
const previousAssessment = await FraudAssessment.findOne({
  transaction: transaction._id
});
  const assessment = scoreTransaction(
    transaction,
    recentCount,
    accountAgeHours
  );

 
  const savedAssessment = await FraudAssessment.findOneAndUpdate(
    {
      transaction: transaction._id
    },
    {
      $set: {
        transactionReference: transaction.transactionReference,
        riskScore: assessment.riskScore,
        riskLevel: assessment.riskLevel,
        recommendation: assessment.recommendation,
        factors: assessment.factors,
        detectionMethod: "rules",
        modelVersion: "rules-v1",
        assessedAt: now
      }
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true
    }
  ).populate(
    "transaction",
    "transactionReference type amountMinor currency createdAt"
  );
    try {
    await AuditLog.create({
      actor: actorId || transaction.initiatedBy,
      action: previousAssessment ? "reviewed" : "created",
      entityType: "fraud_assessment",
      entityId: savedAssessment._id,
      description: previousAssessment
        ? "Transaction fraud assessment reviewed"
        : "Fraud assessment created",
      changes: [
        {
          field: "riskScore",
          oldValue: previousAssessment
            ? String(previousAssessment.riskScore)
            : undefined,
          newValue: String(assessment.riskScore)
        },
        {
          field: "riskLevel",
          oldValue: previousAssessment?.riskLevel,
          newValue: assessment.riskLevel
        },
        {
          field: "recommendation",
          oldValue: previousAssessment?.recommendation,
          newValue: assessment.recommendation
        }
      ]
    });
  } catch (error) {
    console.error("Fraud audit logging failed:", error);
  }

  return savedAssessment;
};

type AssessmentFilters = {
  riskLevel?: unknown;
  page?: unknown;
  limit?: unknown;
};


export const getFraudAssessments = async (
  filters: AssessmentFilters
) => {
  const pageNumber = Number(filters.page);
  const limitNumber = Number(filters.limit);

  const page =
    Number.isInteger(pageNumber) && pageNumber > 0
      ? pageNumber
      : 1;

  const limit =
    Number.isInteger(limitNumber) && limitNumber > 0
      ? Math.min(limitNumber, 100)
      : 10;

  const query: Record<string, unknown> = {};

  if (filters.riskLevel !== undefined) {
    if (
      typeof filters.riskLevel !== "string" ||
      !["low", "medium", "high", "critical"].includes(
        filters.riskLevel
      )
    ) {
      throw new ApiError(400, "Invalid risk level");
    }

    query.riskLevel = filters.riskLevel;
  }

  const skip = (page - 1) * limit;

  const [assessments, total] = await Promise.all([
    FraudAssessment.find(query)
      .populate(
        "transaction",
        "transactionReference type amountMinor currency sourceAccount destinationAccount createdAt"
      )
      .sort({ assessedAt: -1 })
      .skip(skip)
      .limit(limit),

    FraudAssessment.countDocuments(query)
  ]);

  return {
    assessments,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};


export const getAssessmentByTransaction = async (
  transactionId: string
) => {
  if (!mongoose.isValidObjectId(transactionId)) {
    throw new ApiError(400, "Invalid transaction ID");
  }

  const assessment = await FraudAssessment.findOne({
    transaction: transactionId
  }).populate(
    "transaction",
    "transactionReference type amountMinor currency sourceAccount destinationAccount createdAt"
  );

  if (!assessment) {
    throw new ApiError(404, "Fraud assessment not found");
  }

  return assessment;
};


export const getDetectionRules = () => [
  {
    code: "VERY_HIGH_AMOUNT",
    name: "Very High Transaction Amount",
    category: "Amount",
    condition: "₹1,00,000 or above",
    description: "Detects transactions involving very high amounts.",
    points: 30,
    status: "active",
  },
  {
    code: "HIGH_AMOUNT",
    name: "High Transaction Amount",
    category: "Amount",
    condition: "₹50,000 to below ₹1,00,000",
    description: "Detects transactions with high monetary value.",
    points: 20,
    status: "active",
  },
  {
    code: "ELEVATED_AMOUNT",
    name: "Elevated Transaction Amount",
    category: "Amount",
    condition: "₹10,000 to below ₹50,000",
    description: "Detects transactions with elevated monetary value.",
    points: 10,
    status: "active",
  },
  {
    code: "HIGH_TRANSACTION_VELOCITY",
    name: "High Transaction Velocity",
    category: "Velocity",
    condition: "8 or more transactions in 10 minutes",
    description: "Detects unusually frequent account transactions.",
    points: 30,
    status: "active",
  },
  {
    code: "ELEVATED_TRANSACTION_VELOCITY",
    name: "Elevated Transaction Velocity",
    category: "Velocity",
    condition: "5 to 7 transactions in 10 minutes",
    description: "Detects increased transaction frequency.",
    points: 15,
    status: "active",
  },
  {
    code: "NEW_ACCOUNT_ACTIVITY",
    name: "New Account Activity",
    category: "Account Activity",
    condition: "Account age below 24 hours",
    description: "Flags transactions originating from newly created accounts.",
    points: 10,
    status: "active",
  },
  {
    code: "LARGE_TRANSFER",
    name: "Large Transfer",
    category: "Transfer",
    condition: "Transfer amount ₹25,000 or above",
    description: "Detects high-value fund transfers.",
    points: 15,
    status: "active",
  },
];