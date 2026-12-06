import Transaction from "../transactions/Transaction.model.js";
import FraudAssessment from "../fraud/FraudAssessment.model.js";
import InvestigationCase from "../cases/Case.model.js";
import User from "../users/User.model.js";

import { ApiError } from "../../utils/ApiError.js";

type GroupCount = {
  _id: string;
  count: number;
};

type TransactionGroup = {
  _id: string;
  count: number;
  volumeMinor: number;
};

type InvestigatorStats = {
  investigatorId: string;
  name: string;
  email: string;
  totalCases: number;
  activeCases: number;
};

export const getDashboardData = async () => {
  const [
    transactions,
    fraudGroups,
    caseGroups,
    investigators,
    unassignedCases,
    recentHighRisk
  ] = await Promise.all([
    Transaction.aggregate<TransactionGroup>([
      {
        $group: {
          _id: "$type",
          count: { $sum: 1 },
          volumeMinor: { $sum: "$amountMinor" }
        }
      }
    ]),

    FraudAssessment.aggregate<GroupCount>([
      {
        $group: {
          _id: "$riskLevel",
          count: { $sum: 1 }
        }
      }
    ]),

    InvestigationCase.aggregate<GroupCount>([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]),

    InvestigationCase.aggregate<InvestigatorStats>([
      {
        $match: {
          assignedTo: { $ne: null }
        }
      },
      {
        $group: {
          _id: "$assignedTo",
          totalCases: { $sum: 1 },
          activeCases: {
            $sum: {
              $cond: [
                { $in: ["$status", ["open", "under_review"]] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $lookup: {
          from: User.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "user"
        }
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 0,
          investigatorId: { $toString: "$_id" },
          name: "$user.name",
          email: "$user.email",
          totalCases: 1,
          activeCases: 1
        }
      },
      { $sort: { activeCases: -1 } }
    ]),

    InvestigationCase.countDocuments({
      assignedTo: null,
      status: { $in: ["open", "under_review"] }
    }),

    FraudAssessment.find({
      riskLevel: { $in: ["high", "critical"] }
    })
      .select(
        "transactionReference riskLevel riskScore recommendation assessedAt"
      )
      .populate(
        "transaction",
        "transactionReference type amountMinor currency createdAt"
      )
      .sort({ assessedAt: -1 })
      .limit(10)
      .lean()
  ]);

  const transactionCounts = {
    deposit: 0,
    withdrawal: 0,
    transfer: 0
  };

  const volumeByType = {
    deposit: 0,
    withdrawal: 0,
    transfer: 0
  };

  for (const row of transactions) {
    const type = row._id as keyof typeof transactionCounts;

    if (type in transactionCounts) {
      transactionCounts[type] = row.count;
      volumeByType[type] = row.volumeMinor;
    }
  }

  const riskCounts = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0
  };

  for (const row of fraudGroups) {
    const risk = row._id as keyof typeof riskCounts;

    if (risk in riskCounts) {
      riskCounts[risk] = row.count;
    }
  }

  const caseCounts = {
    open: 0,
    under_review: 0,
    resolved: 0,
    closed: 0
  };

  for (const row of caseGroups) {
    const status = row._id as keyof typeof caseCounts;

    if (status in caseCounts) {
      caseCounts[status] = row.count;
    }
  }

  const totalTransactions = transactions.reduce(
    (total, row) => total + row.count,
    0
  );

  const totalVolumeMinor = transactions.reduce(
    (total, row) => total + row.volumeMinor,
    0
  );

  const totalAssessments = fraudGroups.reduce(
    (total, row) => total + row.count,
    0
  );

  const highRiskCount = riskCounts.high + riskCounts.critical;

  const highRiskRate = totalAssessments
    ? Number(((highRiskCount / totalAssessments) * 100).toFixed(2))
    : 0;

  const totalCases = Object.values(caseCounts).reduce(
    (total, count) => total + count,
    0
  );

  return {
    transactions: {
      total: totalTransactions,
      volumeMinor: totalVolumeMinor,
      volume: totalVolumeMinor / 100,
      byType: transactionCounts,
      volumeMinorByType: volumeByType
    },

    fraud: {
      totalAssessments: totalAssessments,
      highRiskCount,
      highRiskRate,
      byRisk: riskCounts
    },

    cases: {
      total: totalCases,
      active: caseCounts.open + caseCounts.under_review,
      unassigned: unassignedCases,
      byStatus: caseCounts
    },

    investigators,
    recentHighRisk
  };
};

export const getMonthlyTrends = async (months: number) => {
  if (!Number.isInteger(months) || months < 1 || months > 24) {
    throw new ApiError(400, "Months must be between 1 and 24");
  }

  const now = new Date();

  const startDate = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - months + 1,
      1
    )
  );

  const [transactionRows, fraudRows] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$createdAt",
              timezone: "UTC"
            }
          },
          count: { $sum: 1 },
          volumeMinor: { $sum: "$amountMinor" }
        }
      }
    ]),

    FraudAssessment.aggregate([
      {
        $match: {
          riskLevel: { $in: ["high", "critical"] },
          assessedAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$assessedAt",
              timezone: "UTC"
            }
          },
          highRiskCount: { $sum: 1 }
        }
      }
    ])
  ]);

  const transactionMap = new Map(
    transactionRows.map((row) => [row._id, row])
  );

  const fraudMap = new Map(
    fraudRows.map((row) => [row._id, row.highRiskCount])
  );

  const trends = [];

  for (let i = 0; i < months; i++) {
    const date = new Date(
      Date.UTC(
        startDate.getUTCFullYear(),
        startDate.getUTCMonth() + i,
        1
      )
    );

    const month = date.toISOString().slice(0, 7);
    const transaction = transactionMap.get(month);

    trends.push({
      month,
      transactionCount: transaction?.count ?? 0,
      volumeMinor: transaction?.volumeMinor ?? 0,
      highRiskCount: fraudMap.get(month) ?? 0
    });
  }

  return trends;
};