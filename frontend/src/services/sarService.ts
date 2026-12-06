
import { api } from "./api";

export type SARReportType = "SAR" | "STR";

export type SARReportStatus =
  | "draft"
  | "under_review"
  | "approved"
  | "rejected";

export interface SARNarrative {
  executive_summary: string;
  customer_profile: string;
  account_activity: string;
  suspicious_activity: string;
  transaction_analysis: string;
  risk_indicators: string[];
  supporting_facts: string[];
  missing_information: string[];
  analyst_review_notes: string[];
}

export interface SARReport {
  _id: string;
  reportNumber: string;
  amlReview: string;
  reportType: SARReportType;
  narrative: SARNarrative;
  status: SARReportStatus;
  generatedByModel?: string;
  generatedAt?: string;
  createdBy: string;
  reviewedBy?: string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export const sarService = {
  generate: async (
    reviewId: string,
    reportType: SARReportType,
    additionalContext?: string
  ) => {
    const response = await api.post<{ data: SARReport }>(
      `/sar/${reviewId}/generate`,
      { reportType, additionalContext },
      { timeout: 90000 }
    );

    return response.data.data;
  },

  list: async (amlReviewId?: string) => {
    const response = await api.get<{ data: SARReport[]; pagination: unknown }>(
      "/sar",
      { params: { amlReviewId } }
    );

    return response.data.data;
  },

  getById: async (reportId: string) => {
    const response = await api.get<{ data: SARReport }>(
      `/sar/${reportId}`
    );

    return response.data.data;
  },

  updateNarrative: async (
    reportId: string,
    narrative: SARNarrative
  ) => {
    const response = await api.patch<{ data: SARReport }>(
      `/sar/${reportId}/narrative`,
      { narrative }
    );

    return response.data.data;
  },

  submit: async (reportId: string) => {
    const response = await api.patch<{ data: SARReport }>(
      `/sar/${reportId}/submit`
    );

    return response.data.data;
  },

  review: async (
    reportId: string,
    decision: "approved" | "rejected",
    reviewNote: string
  ) => {
    const response = await api.patch<{ data: SARReport }>(
      `/sar/${reportId}/review`,
      { decision, reviewNote }
    );

    return response.data.data;
  },

  exportPDF: async (reportId: string) => {
    const response = await api.get(
      `/sar/${reportId}/export`,
      { responseType: "blob" }
    );

    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");

    link.href = url;
    link.download = `SAR-${reportId}.pdf`;
    link.click();

    URL.revokeObjectURL(url);
  },
};
