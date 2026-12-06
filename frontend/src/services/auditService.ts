import { api } from "./api";

export interface AuditActor {
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
}

export interface AuditChange {
  field: string;
  oldValue?: string;
  newValue?: string;
}

export interface AuditLogRecord {
  _id: string;
  actor: AuditActor | string;
  action: string;
  entityType: string;
  entityId?: string;
  description: string;
  changes?: AuditChange[];
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface AuditListResult {
  logs: AuditLogRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AuditFilters {
  page?: number;
  limit?: number;
  action?: string;
  entityType?: string;
  actor?: string;
  entityId?: string;
  search?: string;
}

export const auditService = {
  list: async (params: AuditFilters = {}): Promise<AuditListResult> =>
    (await api.get("/audit", { params })).data.data,

  getById: async (id: string): Promise<AuditLogRecord> =>
    (await api.get(`/audit/${id}`)).data.data,
};
