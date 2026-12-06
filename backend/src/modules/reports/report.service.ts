import Customer from "../customers/Customer.model.js";
import Account from "../accounts/Account.model.js";
import Transaction from "../transactions/Transaction.model.js";
import FraudAssessment from "../fraud/FraudAssessment.model.js";
import AMLReview from "../aml/AMLReview.model.js";
import Alert from "../alerts/Alert.model.js";
import AuditLog from "../audit/AuditLog.model.js";

interface ReportFilters{
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
  type?: string;
  status?: string;
  riskLevel?: string;
  action?: string;
  entityType?: string;
}

const buildDateFilter =(from?: Date, to?: Date) => {
  const createdAt: Record<string, Date> = {};
  if (from) createdAt.$gte = from;
  if (to) createdAt.$lte = to;

  return Object.keys(createdAt).length ? { createdAt } : {};
};

const getPagination = (page = 1, limit = 20) => ({page,limit,skip: (page - 1) * limit,});

const getPaginationInfo = (
  page: number,
  limit: number,
  total: number
) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});


export const getSummaryReport = async (filters: ReportFilters) => {
  const dateFilter = buildDateFilter(filters.from, filters.to);

  const [
    totalCustomers,
    totalAccounts,
    totalTransactions,
    transactionsByType,
    totalFraudAssessments,
    fraudByRisk,
    totalAMLReviews,
    amlByStatus,
    totalAlerts,
    totalAuditLogs,
  ] = await Promise.all([
    Customer.countDocuments(dateFilter),
    Account.countDocuments(dateFilter),
    Transaction.countDocuments(dateFilter),

    Transaction.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: "$type",
          count: { $sum: 1 },
          totalAmountMinor: { $sum: "$amountMinor" },
        },
      },
    ]),

    FraudAssessment.countDocuments(dateFilter),

    FraudAssessment.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: "$riskLevel",
          count: { $sum: 1 },
          averageRiskScore: { $avg: "$riskScore" },
        },
      },
    ]),

    AMLReview.countDocuments(dateFilter),

    AMLReview.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),

    Alert.countDocuments(dateFilter),
    AuditLog.countDocuments(dateFilter),
  ]);

  return {
    customers: totalCustomers,
    accounts: totalAccounts,
    transactions: {
      total: totalTransactions,
      byType: transactionsByType,
    },
    fraud: {
      total: totalFraudAssessments,
      byRiskLevel: fraudByRisk,
    },
    aml: {
      total: totalAMLReviews,
      byStatus: amlByStatus,
    },
    alerts: totalAlerts,
    auditLogs: totalAuditLogs,
  };
};


export const getTransactionReport = async (
  filters: ReportFilters
) => {
  const { page, limit, skip } = getPagination(
    filters.page,
    filters.limit
  );

  const query: Record<string, any> = {
    ...buildDateFilter(filters.from, filters.to),
  };

  if (filters.type) query.type = filters.type;
  if (filters.status) query.status = filters.status;

  const [transactions, total] = await Promise.all([
    Transaction.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Transaction.countDocuments(query),
  ]);

  return {
    transactions,
    pagination: getPaginationInfo(page, limit, total),
  };
};


export const getFraudReport = async (
  filters: ReportFilters
) => {
  const { page, limit, skip } = getPagination(
    filters.page,
    filters.limit
  );

  const query: Record<string, any> = {
    ...buildDateFilter(filters.from, filters.to),
  };

  if (filters.riskLevel) query.riskLevel = filters.riskLevel;

  const [assessments, total] = await Promise.all([
    FraudAssessment.find(query)
      .populate("transaction")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    FraudAssessment.countDocuments(query),
  ]);

  return {
    assessments,
    pagination: getPaginationInfo(page, limit, total),
  };
};


export const getAMLReport = async (
  filters: ReportFilters
) => {
  const { page, limit, skip } = getPagination(
    filters.page,
    filters.limit
  );

  const query: Record<string, any> = {
    ...buildDateFilter(filters.from, filters.to),
  };

  if (filters.riskLevel) query.riskLevel = filters.riskLevel;
  if (filters.status) query.status = filters.status;

  const [reviews, total] = await Promise.all([
    AMLReview.find(query)
      .populate("customer", "fullName email")
      .populate("account")
      .populate("transactions")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    AMLReview.countDocuments(query),
  ]);

  return {
    reviews,
    pagination: getPaginationInfo(page, limit, total),
  };
};


export const getAuditReport = async (
  filters: ReportFilters
) => {
  const { page, limit, skip } = getPagination(
    filters.page,
    filters.limit
  );

  const query: Record<string, any> = {
    ...buildDateFilter(filters.from, filters.to),
  };

  if (filters.action) query.action = filters.action;
  if (filters.entityType) query.entityType = filters.entityType;

  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    AuditLog.countDocuments(query),
  ]);

  return {
    logs,
    pagination: getPaginationInfo(page, limit, total),
  };
};

export type ReportExportType =
  | "transactions"
  | "fraud"
  | "aml"
  | "audit";

export const getReportExportRows = async (
  reportType: ReportExportType,
  filters: ReportFilters
): Promise<Record<string, unknown>[]> => {
  const query: Record<string, any> = {
    ...buildDateFilter(filters.from, filters.to),
  };


  if (reportType === "transactions") {
    if (filters.type) query.type = filters.type;
    if (filters.status) query.status = filters.status;

    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .lean();

    return transactions.map((item: any) => ({
      transactionReference: item.transactionReference,
      type: item.type,
      sourceAccount: String(item.sourceAccount || ""),
      destinationAccount: String(item.destinationAccount || ""),
      amountMinor: item.amountMinor,
      currency: item.currency,
      status: item.status,
      description: item.description || "",
      createdAt: item.createdAt,
    }));
  }

  if (reportType === "fraud") {
    if (filters.riskLevel) query.riskLevel = filters.riskLevel;

    const assessments = await FraudAssessment.find(query)
      .populate("transaction", "transactionReference")
      .sort({ createdAt: -1 })
      .lean();

    return assessments.map((item: any) => ({
      transactionReference:
        item.transaction?.transactionReference ||
        item.transactionReference ||
        "",
      riskScore: item.riskScore,
      riskLevel: item.riskLevel,
      recommendation: item.recommendation,
      detectionMethod: item.detectionMethod,
      modelVersion: item.modelVersion,
      factors: JSON.stringify(item.factors || []),
      assessedAt: item.assessedAt,
      createdAt: item.createdAt,
    }));
  }

  
  if (reportType === "aml") {
    if (filters.riskLevel) query.riskLevel = filters.riskLevel;
    if (filters.status) query.status = filters.status;

    const reviews = await AMLReview.find(query)
      .populate("customer", "fullName email")
      .populate("account", "accountNumber")
      .populate("transactions", "transactionReference")
      .sort({ createdAt: -1 })
      .lean();

    return reviews.map((item: any) => ({
      reviewNumber: item.reviewNumber,
      customerName: item.customer?.fullName || "",
      customerEmail: item.customer?.email || "",
      accountNumber: item.account?.accountNumber || "",
      transactionReferences: (item.transactions || [])
        .map((transaction: any) => transaction.transactionReference)
        .join("; "),
      triggerType: item.triggerType,
      description: item.description,
      riskScore: item.riskScore,
      riskLevel: item.riskLevel,
      reasons: (item.reasons || []).join("; "),
      status: item.status,
      reviewNote: item.reviewNote || "",
      createdAt: item.createdAt,
    }));
  }

  if (reportType === "audit") {
    if (filters.action) query.action = filters.action;
    if (filters.entityType) query.entityType = filters.entityType;

    const logs = await AuditLog.find(query)
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .lean();

    return logs.map((item: any) => ({
      actorName: item.actor?.name || "",
      actorEmail: item.actor?.email || "",
      action: item.action,
      entityType: item.entityType,
      entityId: String(item.entityId || ""),
      description: item.description || "",
      changes: JSON.stringify(item.changes || []),
      ipAddress: item.ipAddress || "",
      createdAt: item.createdAt,
    }));
  }

  return [];
};