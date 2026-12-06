import FraudAssessment from "../modules/fraud/FraudAssessment.model.js";
import Transaction from "../modules/transactions/Transaction.model.js";
import Alert from "../modules/alerts/Alert.model.js";
import { logger } from "../utils/logger.js";

export const runModelMonitoring = async () => {
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const assessmentFilter = {
    assessedAt: { $gte: since },
  };

  const [transactions, assessments, riskDistribution, highRiskAlerts] =
    await Promise.all([
      Transaction.countDocuments({
        createdAt: { $gte: since },
      }),

      FraudAssessment.countDocuments(assessmentFilter),

      FraudAssessment.aggregate([
        { $match: assessmentFilter },
        {
          $group: {
            _id: "$riskLevel",
            count: { $sum: 1 },
            averageRiskScore: { $avg: "$riskScore" },
          },
        },
        { $sort: { count: -1 } },
      ]),

      Alert.countDocuments({
        createdAt: { $gte: since },
        severity: { $in: ["high", "critical"] },
      }),
    ]);

  const averageRiskScore =
    riskDistribution.length > 0
      ? riskDistribution.reduce(
          (total, item) =>
            total + item.averageRiskScore * item.count,
          0
        ) / assessments
      : null;

  const metrics = {
    modelVersion: "rules-v1",
    detectionMethod: "rules",
    windowStart: since.toISOString(),
    windowEnd: now.toISOString(),
    transactions,
    assessments,
    averageRiskScore:
      averageRiskScore === null
        ? null
        : Number(averageRiskScore.toFixed(2)),
    riskDistribution,
    highRiskAlerts,
  };

  logger.info("Fraud model monitoring completed", metrics);

  return metrics;
};