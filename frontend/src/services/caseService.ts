import { api } from "./api";

export type CaseStatus =
  | "open"
  | "under_review"
  | "resolved"
  | "closed";

export type CasePriority = "high" | "critical";

export type EvidenceType =
  | "document"
  | "screenshot"
  | "statement"
  | "other";

export interface CaseUser {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface CaseAssessment {
  _id: string;
  riskScore: number;
  riskLevel: string;
  recommendation: string;
  factors: Array<{
    code: string;
    description: string;
    points: number;
  }>;
}

export interface CaseTransaction {
  _id: string;
  transactionReference: string;
  type: string;
  amountMinor: number;
  currency: string;
  status: string;
  description?: string;
  createdAt?: string;
}

export interface CaseNote {
  _id: string;
  author: CaseUser | string;
  message: string;
  createdAt: string;
}

export interface CaseEvidence {
  _id: string;
  uploadedBy: CaseUser | string;
  title: string;
  evidenceType: EvidenceType;
  description?: string;
  referenceUrl?: string;

  originalName?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;

  createdAt: string;
}

export interface CaseStatusHistory {
  _id: string;
  fromStatus: CaseStatus | null;
  toStatus: CaseStatus;
  changedBy: CaseUser | string;
  note?: string;
  changedAt: string;
}

export interface CaseAuditEntry {
  _id: string;
  action: string;
  performedBy: CaseUser | string;
  details: string;
  createdAt: string;
}

export interface CaseRecord {
  _id: string;
  caseNumber: string;
  assessment: CaseAssessment | string;
  transaction: CaseTransaction | string;
  assignedTo: CaseUser | string | null;
  status: CaseStatus;
  priority: CasePriority;
  riskLevel: string;
  riskScore: number;
  summary: string;
  notes: CaseNote[];
  evidence: CaseEvidence[];
  statusHistory: CaseStatusHistory[];
  auditTrail: CaseAuditEntry[];
  createdBy: CaseUser | string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseListResult {
  cases: CaseRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface CaseFilters {
  page?: number;
  limit?: number;
  status?: CaseStatus;
  priority?: CasePriority;
  assignedTo?: string;
}

export const caseService = {
  list: async (filters: CaseFilters = {}) => {
    const response = await api.get<{
      data: CaseListResult;
    }>("/cases", {
      params: filters,
    });

    return response.data.data;
  },

  getById: async (caseId: string) => {
    const response = await api.get<{
      data: CaseRecord;
    }>(`/cases/${caseId}`);

    return response.data.data;
  },

  assignees: async () => {
    const response = await api.get<{
      data: CaseUser[];
    }>("/users/assignees");

    return response.data.data.filter(
      (user) => user.role === "investigator"
    );
  },

  assign: async (caseId: string, assignedTo: string) => {
    const response = await api.patch<{
      data: CaseRecord;
    }>(`/cases/${caseId}/assign`, {
      assignedTo,
    });

    return response.data.data;
  },

  updateStatus: async (
    caseId: string,
    payload: {
      status: CaseStatus;
      note?: string;
    }
  ) => {
    const response = await api.patch<{
      data: CaseRecord;
    }>(`/cases/${caseId}/status`, payload);

    return response.data.data;
  },

  addNote: async (caseId: string, message: string) => {
    const response = await api.post<{
      data: CaseRecord;
    }>(`/cases/${caseId}/notes`, {
      message,
    });

    return response.data.data;
  },

  addEvidence: async (
    caseId: string,
    payload: {
      title: string;
      evidenceType: EvidenceType;
      description?: string;
      referenceUrl?: string;
    }
  ) => {
    const response = await api.post<{
      data: CaseRecord;
    }>(`/cases/${caseId}/evidence`, payload);

    return response.data.data;
  },
  uploadEvidence: async (
  caseId: string,
  file: File,
  title: string,
  description?: string
) => {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("title", title);

  if (description) {
    formData.append("description", description);
  }

  const response = await api.post<{
    data: CaseRecord;
  }>(`/cases/${caseId}/evidence/upload`, formData);

  return response.data.data;
},

downloadEvidence: async (
  caseId: string,
  evidenceId: string,
  originalName?: string
) => {
  const response = await api.get(
    `/cases/${caseId}/evidence/${evidenceId}/download`,
    {
      responseType: "blob",
    }
  );

  const disposition = String(
    response.headers["content-disposition"] ?? ""
  );

  const match = disposition.match(
    /filename\*?=(?:UTF-8'')?["']?([^;"']+)/i
  );

  let filename = originalName || "case-evidence";

  if (match?.[1]) {
    try {
      filename = decodeURIComponent(match[1].trim());
    } catch {
      filename = match[1].trim();
    }
  }

  const fileUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");

  link.href = fileUrl;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
},
};