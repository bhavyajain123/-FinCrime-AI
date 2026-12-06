import { api } from "./api";

export type AMLRiskLevel = "low" | "medium" | "high" | "critical";

export type AMLReviewStatus =
  | "open"
  | "under_review"
  | "escalated"
  | "cleared"
  | "closed";

export type AMLTriggerType =
  | "transaction_monitoring"
  | "customer_risk"
  | "unusual_pattern"
  | "manual";

export interface AMLUser {
  _id: string;
  name: string;
  email: string;
  role: "analyst" | "investigator";
}
export interface AMLCustomer {
  _id: string;
  customerCode: string;
  fullName: string;
  country: string;
  kycStatus: string;
  riskLevel: AMLRiskLevel;
}

export interface AMLAccount {
  _id: string;
  accountNumber: string;
  accountType: string;
  currency: string;
  status: string;
  branch?: string;
}

export interface AMLTransaction {
  _id: string;
  transactionReference: string;
  type: string;
  amountMinor: number;
  currency: string;
  status: string;
  description?: string;
  createdAt: string;
  sourceAccount?: AMLAccount | string;
  destinationAccount?: AMLAccount | string;
}

export interface AMLAlert {
  _id: string;
  alertNumber: string;
  title: string;
  category: string;
  severity: string;
  status: string;
}

export interface AMLReviewRecord {
  _id: string;
  reviewNumber: string;
customer: string | AMLCustomer | null;
account?: string | AMLAccount | null;
transactions: Array<string | AMLTransaction>;
alert?: string | AMLAlert | null;
  triggerType: AMLTriggerType;
  description: string
  riskScore: number;
  riskLevel: AMLRiskLevel;
  reasons: string[];
  status: AMLReviewStatus;
  assignedTo?: AMLUser | string;
  createdBy?: AMLUser | string;
  reviewedBy?: AMLUser | string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AMLListResult {
  reviews: AMLReviewRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface AMLFilters {
  page?: number;
  limit?: number;
  status?: AMLReviewStatus;
  riskLevel?: AMLRiskLevel;
  search?: string;
}

export const amlService = {
  list: async (filters: AMLFilters = {}) => {
    const response = await api.get<{ data: AMLListResult }>("/aml", {
      params: filters,
    });

    return response.data.data;
  },

  assignees: async () => {
    const response = await api.get<{ data: AMLUser[] }>(
      "/users/assignees"
    );

    return response.data.data;
  },

  assign: async (reviewId: string, assignedTo: string) => {
    const response = await api.patch<{ data: AMLReviewRecord }>(
      `/aml/${reviewId}/assign`,
      { assignedTo }
    );

    return response.data.data;
  },

  updateStatus: async (
    reviewId: string,
    payload: {
      status: AMLReviewStatus;
      reviewNote?: string;
    }
  ) => {
    const response = await api.patch<{ data: AMLReviewRecord }>(
      `/aml/${reviewId}/status`,
      payload
    );

    return response.data.data;
  },

  getById: async (reviewId: string) => {
    const response = await api.get<{ data: AMLReviewRecord }>(
      `/aml/${reviewId}`
    );

    return response.data.data;
  },
};