
import { api } from "./api";

export interface DashboardSummary {
  transactions: {
    total: number;
    volumeMinor: number;
    volume: number;
    byType: {
      deposit: number;
      withdrawal: number;
      transfer: number;
    };
    volumeMinorByType: {
      deposit: number;
      withdrawal: number;
      transfer: number;
    };
  };

  fraud: {
    totalAssessments: number;
    highRiskCount: number;
    highRiskRate: number;
    byRisk: {
      low: number;
      medium: number;
      high: number;
      critical: number;
    };
  };

  cases: {
    total: number;
    active: number;
    unassigned: number;
    byStatus: {
      open: number;
      under_review: number;
      resolved: number;
      closed: number;
    };
  };

  investigators: {
    investigatorId: string;
    name: string;
    email: string;
    totalCases: number;
    activeCases: number;
  }[];

  recentHighRisk: {
    _id: string;
    transactionReference: string;
    riskLevel: "low" | "medium" | "high" | "critical";
    riskScore: number;
    recommendation: string;
    assessedAt: string;
  }[];
}

export interface DashboardTrend {
  month: string;
  transactionCount: number;
  volumeMinor: number;
  highRiskCount: number;
}

export const dashboardService = {
  summary: async (): Promise<DashboardSummary> => {
    const response = await api.get<{ data: DashboardSummary }>(
      "/analytics/dashboard"
    );

    return response.data.data;
  },

  trends: async (months = 6): Promise<DashboardTrend[]> => {
    const response = await api.get<{ data: DashboardTrend[] }>(
      "/analytics/trends",
      { params: { months } }
    );

    return response.data.data;
  },
};
