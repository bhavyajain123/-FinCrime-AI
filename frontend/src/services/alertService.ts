
import { api } from "./api";

export type AlertSeverity = "low" | "medium" | "high" | "critical";

export type AlertStatus =
  | "open"
  | "acknowledged"
  | "investigating"
  | "resolved"
  | "false_positive";

export interface AlertUser {
  _id: string;
  name: string;
  email: string;
  role: "analyst" | "investigator";
}

export interface AlertRecord {
  _id: string;
  alertNumber: string;
  title: string;
  message: string;
  category: string;
  severity: AlertSeverity;
  status: AlertStatus;
  sourceType?: string;
  sourceId?: string;
  assignedTo?: AlertUser | string;
  createdBy?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  } | string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

interface AlertListResponse {
  alerts: AlertRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const alertService = {
  list: async () => {
    const response = await api.get<{
      data: AlertListResponse;
    }>("/alerts", {
      params: {
        page: 1,
        limit: 100,
      },
    });

    return response.data.data;
  },

  assignees: async (): Promise<AlertUser[]> => {
    const response = await api.get<{
      data: AlertUser[];
    }>("/users/assignees");

    return response.data.data;
  },

  assign: async (id: string, assignedTo: string) => {
    const response = await api.patch(
      `/alerts/${id}/assign`,
      { assignedTo }
    );

    return response.data.data;
  },

  updateStatus: async (
    id: string,
    payload: {
      status: AlertStatus;
      resolutionNote?: string;
    }
  ) => {
    const response = await api.patch(
      `/alerts/${id}/status`,
      payload
    );

    return response.data.data;
  },
};
