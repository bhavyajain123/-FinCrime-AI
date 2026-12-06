
import {randomBytes} from "node:crypto";
import mongoose from "mongoose";
import { ApiError } from "../../utils/ApiError.js";
import {env} from "../../config/env.js";
import AMLReview from "../aml/AMLReview.model.js";
import { generateSARPDF } from "./sar.pdf.js";
import SARReport, {
  type ISARNarrative,
  type SARReportType,
} from "./SARReport.model.js";
import {createAuditLog} from "../audit/audit.service.js";

interface PopulatedAccount {
  accountNumber: string;
  accountType: string;
  currency: string;
  status: string;
  branch?: string;
}

interface PopulatedTransaction {
  transactionReference: string;
  type: string;
  amountMinor: number;
  currency: string;
  status: string;
  description?: string;
  createdAt: Date;
  sourceAccount?: PopulatedAccount;
  destinationAccount?: PopulatedAccount;
}

interface AMLReviewData {
  _id: mongoose.Types.ObjectId;
  reviewNumber: string;
  customer: {
    customerCode: string;
    fullName: string;
    country: string;
    kycStatus: string;
    riskLevel: string;
    occupation?: string;
  };
  account?: PopulatedAccount;
  transactions: PopulatedTransaction[];
  description: string;
  riskScore: number;
  riskLevel: string;
  reasons: string[];
}

interface AIResponse {
  success: boolean;
  case_reference: string;
  report_type: SARReportType;
  model_name: string;
  narrative: ISARNarrative;
}

const generateReportNumber = () => {
  const random = randomBytes(3).toString("hex").toUpperCase();
  return `SAR-${Date.now()}-${random}`;
};

export const generateSARReport = async (
  amlReviewId: string,
  reportType: SARReportType,
  createdBy: string,
  additionalContext?: string
) => {
  if (
    !mongoose.Types.ObjectId.isValid(amlReviewId) ||
    !mongoose.Types.ObjectId.isValid(createdBy)
  ) {
    throw new Error("Invalid AML review or user ID");
  }

  const review = await AMLReview.findById(amlReviewId)
    .populate({
      path: "customer",
      select: "customerCode fullName country kycStatus riskLevel occupation",
    })
    .populate({
      path: "account",
      select: "accountNumber accountType currency status branch",
    })
    .populate({
      path: "transactions",
      select:
        "transactionReference type amountMinor currency status description createdAt sourceAccount destinationAccount",
      populate: [
        {
          path: "sourceAccount",
          select: "accountNumber accountType currency",
        },
        {
          path: "destinationAccount",
          select: "accountNumber accountType currency",
        },
      ],
    })
    .lean();

  if (!review) {
    throw new Error("AML review not found");
  }

  const data = review as unknown as AMLReviewData;

  const customerFacts = {
    customer_code: data.customer.customerCode,
    full_name: data.customer.fullName,
    country: data.customer.country,
    kyc_status: data.customer.kycStatus,
    existing_risk_level: data.customer.riskLevel,
    occupation: data.customer.occupation ?? null,
  };

  const accountFacts = data.account
    ? [
        {
          account_number: data.account.accountNumber,
          account_type: data.account.accountType,
          currency: data.account.currency,
          status: data.account.status,
          branch: data.account.branch ?? null,
        },
      ]
    : [];

  const transactionFacts = data.transactions.map((transaction) => ({
    transaction_reference: transaction.transactionReference,
    type: transaction.type,
    amount_minor: transaction.amountMinor,
    currency: transaction.currency,
    status: transaction.status,
    description: transaction.description ?? null,
    transaction_date: new Date(transaction.createdAt).toISOString(),
    source_account: transaction.sourceAccount
      ? {
          account_number: transaction.sourceAccount.accountNumber,
          account_type: transaction.sourceAccount.accountType,
        }
      : null,
    destination_account: transaction.destinationAccount
      ? {
          account_number: transaction.destinationAccount.accountNumber,
          account_type: transaction.destinationAccount.accountType,
        }
      : null,
  }));

  const baseUrl = env.AI_SERVICE_URL.replace(/\/+$/, "");

  const response = await fetch(`${baseUrl}/api/v1/sar/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      report_type: reportType,
      case_reference: data.reviewNumber,
      customer_facts: customerFacts,
      account_facts: accountFacts,
      transaction_facts: transactionFacts,
      risk_indicators: data.reasons,
      additional_context: [
        data.description,
        `AML review risk score: ${data.riskScore}`,
        `AML review risk level: ${data.riskLevel}`,
        additionalContext,
      ]
        .filter(Boolean)
        .join("\n"),
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    throw new Error(
      `SAR AI service returned HTTP ${response.status}`
    );
  }

  const aiResult = (await response.json()) as AIResponse;

  if (
    !aiResult.success ||
    !aiResult.narrative ||
    aiResult.case_reference !== data.reviewNumber
  ) {
    throw new Error("Invalid SAR AI service response");
  }

  const report = await SARReport.create({
    reportNumber: generateReportNumber(),
    amlReview: data._id,
    reportType,
    narrative: aiResult.narrative,
    status: "draft",
    generatedByModel: aiResult.model_name,
    generatedAt: new Date(),
    createdBy: new mongoose.Types.ObjectId(createdBy),
  });

  await createAuditLog(
    {
      action: "created",
      entityType: "sar_report",
      entityId: report._id.toString(),
      description: `${reportType} draft generated for AML review ${data.reviewNumber}`,
      changes: [
        {
          field: "status",
          newValue: "draft",
        },
      ],
    },
    createdBy
  );

  return report;
};


import type { SARReportStatus } from "./SARReport.model.js";

interface SARReportFilters {
  page?: number;
  limit?: number;
  status?: SARReportStatus;
  amlReviewId?: string;
}


export const getSARReports = async (filters: SARReportFilters = {}) => {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 10));

  const query: Record<string, unknown> = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.amlReviewId) {
    if (!mongoose.Types.ObjectId.isValid(filters.amlReviewId)) {
      throw new ApiError(400, "Invalid AML review ID");
    }

    query.amlReview = filters.amlReviewId;
  }

  const [reports, total] = await Promise.all([
    SARReport.find(query)
      .populate("amlReview", "reviewNumber riskLevel status")
      .populate("createdBy", "name email role")
      .populate("reviewedBy", "name email role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    SARReport.countDocuments(query),
  ]);

  return {
    reports,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};


export const getSARReportById = async (reportId: string) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw new ApiError(400, "Invalid SAR report ID");
  }

  const report = await SARReport.findById(reportId)
    .populate("amlReview", "reviewNumber riskLevel riskScore status")
    .populate("createdBy", "name email role")
    .populate("reviewedBy", "name email role");

  if (!report) {
    throw new ApiError(404, "SAR report not found");
  }

  return report;
};


export const updateSARNarrative = async (
  reportId: string,
  narrative: ISARNarrative,
  updatedBy: string,
  role: string
) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw new ApiError(400, "Invalid SAR report ID");
  }

  const report = await SARReport.findById(reportId);

  if (!report) {
    throw new ApiError(404, "SAR report not found");
  }

  if (report.status !== "draft") {
    throw new ApiError(409, "Only draft reports can be edited");
  }

  const isOwner = report.createdBy.toString() === updatedBy;

  if (!isOwner && role !== "admin") {
    throw new ApiError(403, "You cannot edit this SAR report");
  }

  const oldNarrative = JSON.stringify(report.narrative);

  report.narrative = narrative;
  await report.save();

  await createAuditLog(
    {
      action: "updated",
      entityType: "sar_report",
      entityId: report._id.toString(),
      description: `Narrative updated for report ${report.reportNumber}`,
      changes: [
        {
          field: "narrative",
          oldValue: oldNarrative,
          newValue: "Updated narrative",
        },
      ],
    },
    updatedBy
  );

  return report;
};

export const submitSARForReview = async (
  reportId: string,
  submittedBy: string,
  role: string
) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw new ApiError(400, "Invalid SAR report ID");
  }

  const report = await SARReport.findById(reportId);

  if (!report) {
    throw new ApiError(404, "SAR report not found");
  }

  if (report.status !== "draft") {
    throw new ApiError(409, "Only draft reports can be submitted");
  }

  const isOwner = report.createdBy.toString() === submittedBy;

  if (!isOwner && role !== "admin") {
    throw new ApiError(403, "You cannot submit this SAR report");
  }

  report.status = "under_review";
  await report.save();

  await createAuditLog(
    {
      action: "status_changed",
      entityType: "sar_report",
      entityId: report._id.toString(),
      description: `Report ${report.reportNumber} submitted for review`,
      changes: [
        {
          field: "status",
          oldValue: "draft",
          newValue: "under_review",
        },
      ],
    },
    submittedBy
  );

  return report;
};


export const reviewSARReport = async (
  reportId: string,
  reviewerId: string,
  decision: "approved" | "rejected",
  reviewNote: string
) => {
  if (
    !mongoose.Types.ObjectId.isValid(reportId) ||
    !mongoose.Types.ObjectId.isValid(reviewerId)
  ) {
    throw new ApiError(400, "Invalid report or reviewer ID");
  }

  const report = await SARReport.findById(reportId);

  if (!report) {
    throw new ApiError(404, "SAR report not found");
  }

  if (report.status !== "under_review") {
    throw new ApiError(409, "Only reports under review can be approved or rejected");
  }

  if (report.createdBy.toString() === reviewerId) {
    throw new ApiError(403, "You cannot review your own SAR report");
  }

  const previousStatus = report.status;

  report.status = decision;
  report.reviewedBy = new mongoose.Types.ObjectId(reviewerId);
  report.reviewNote = reviewNote;
  report.reviewedAt = new Date();

  await report.save();

  await createAuditLog(
    {
      action: "reviewed",
      entityType: "sar_report",
      entityId: report._id.toString(),
      description: `Report ${report.reportNumber} ${decision}`,
      changes: [
        {
          field: "status",
          oldValue: previousStatus,
          newValue: decision,
        },
      ],
    },
    reviewerId
  );

  return report;
};


export const exportSARReportPDF = async (
  reportId: string,
  exportedBy: string
) => {
  if (
    !mongoose.Types.ObjectId.isValid(reportId) ||
    !mongoose.Types.ObjectId.isValid(exportedBy)
  ) {
    throw new ApiError(400, "Invalid report or user ID");
  }

  const report = await SARReport.findById(reportId);

  if (!report) {
    throw new ApiError(404, "SAR report not found");
  }

  if (report.status !== "approved") {
    throw new ApiError(
      409,
      "Only approved SAR reports can be exported"
    );
  }

  const pdf = generateSARPDF(report);

  await createAuditLog(
    {
      action: "exported",
      entityType: "sar_report",
      entityId: report._id.toString(),
      description: `PDF exported for report ${report.reportNumber}`,
      changes: [
        {
          field: "pdf_export",
          newValue: "exported",
        },
      ],
    },
    exportedBy
  );

  return {
    pdf,
    reportNumber: report.reportNumber,
  };
};
