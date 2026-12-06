import { api } from "./api";

export type ReportType = "transactions" | "fraud" | "aml" | "audit";

export interface ReportFilters {
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  type?: "deposit" | "withdrawal" | "transfer";
  status?: string;
  riskLevel?: "low" | "medium" | "high" | "critical";
  action?: string;
  entityType?: string;
}

export interface ReportSummary {
  customers: number;
  accounts: number;
  transactions: {
    total: number;
    byType: Array<{ _id: string; count: number; totalAmountMinor: number }>;
  };
  fraud: {
    total: number;
    byRiskLevel: Array<{ _id: string; count: number; averageRiskScore: number }>;
  };
  aml: {
    total: number;
    byStatus: Array<{ _id: string; count: number }>;
  };
  alerts: number;
  auditLogs: number;
}

export interface ReportRow {
  [key: string]: unknown;
}

export interface ReportPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ReportDataset {
  rows: ReportRow[];
  pagination: ReportPagination;
}

export interface ReportJob {
  jobId: string;
  state: string;
  result?: {
    reportType?: string;
    fileName?: string;
    rowCount?: number;
    generatedAt?: string;
  };
  error?: string;
}

const emptyPagination: ReportPagination = {
  total: 0,
  page: 1,
  limit: 20,
  totalPages: 0,
};

export const reportService = {
  summary: async (filters: Pick<ReportFilters, "from" | "to"> = {}) => {
    const response = await api.get("/reports/summary", { params: filters });
    return response.data.data as ReportSummary;
  },

  dataset: async (
    reportType: ReportType,
    filters: ReportFilters
  ): Promise<ReportDataset> => {
    const response = await api.get(`/reports/${reportType}`, { params: filters });
    const data = response.data.data;

    const rows: ReportRow[] =
      reportType === "transactions"
        ? data.transactions ?? []
        : reportType === "fraud"
          ? data.assessments ?? []
          : reportType === "aml"
            ? data.reviews ?? []
            : data.logs ?? [];

    return {
      rows,
      pagination: data.pagination ?? emptyPagination,
    };
  },

  exportCSV: async (reportType: ReportType, filters: ReportFilters) => {
    const response = await api.get(`/reports/export/${reportType}`, {
      params: filters,
      responseType: "blob",
    });
    return response.data as Blob;
  },

  createJob: async (payload: {
    reportType: ReportType;
    filters: ReportFilters;
  }): Promise<{ jobId: string; state: string }> => {
    const response = await api.post("/reports/jobs", payload);
    return response.data.data;
  },

  jobStatus: async (jobId: string): Promise<ReportJob> => {
    const response = await api.get(`/reports/jobs/${encodeURIComponent(jobId)}`);
    return response.data.data;
  },

  downloadJob: async (jobId: string) => {
    const response = await api.get(
      `/reports/jobs/${encodeURIComponent(jobId)}/download`,
      { responseType: "blob" }
    );
    return response.data as Blob;
  },
};
