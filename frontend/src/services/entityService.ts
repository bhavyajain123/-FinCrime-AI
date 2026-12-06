import { api } from "./api";

export type CustomerRiskLevel =
  | "low"
  | "medium"
  | "high"
  | "critical";

export type KycStatus =
  | "pending"
  | "verified"
  | "rejected";

export interface CustomerRecord {
  _id: string;
  customerCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  country: string;
  occupation?: string;
  address?: string;
  kycStatus: KycStatus;
  riskLevel: CustomerRiskLevel;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    _id: string;
    name: string;
    email: string;
  } | string;
}

export interface CustomerListResult {
  customers: CustomerRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CustomerFilters {
  page?: number;
  limit?: number;
  search?: string;
  riskLevel?: CustomerRiskLevel;
  kycStatus?: KycStatus;
}

export const entityService = {
  list: async (filters: CustomerFilters = {}) => {
    const response = await api.get<{
      data: CustomerListResult;
    }>("/customers", {
      params: filters,
    });

    return response.data.data;
  },

  get: async (id: string) => {
    const response = await api.get<{
      data: CustomerRecord;
    }>(`/customers/${id}`);

    return response.data.data;
  },
};