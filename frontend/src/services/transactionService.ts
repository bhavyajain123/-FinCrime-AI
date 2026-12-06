import { api } from "./api";

type BackendRisk = "low" | "medium" | "high" | "critical";

interface CustomerRecord {
  fullName: string;
  country: string;
}

interface AccountRecord {
  _id: string;
  accountNumber: string;
  accountType: string;
  customer?: CustomerRecord | string;
}

interface BackendTransaction {
  _id: string;
  transactionReference: string;
  type: string;
  sourceAccount?: AccountRecord | string | null;
  destinationAccount?: AccountRecord | string | null;
  amountMinor: number;
  currency: string;
  status: string;
  description?: string;
  createdAt: string;
  initiatedBy?: {
    name?: string;
    email?: string;
  } | string;
}

export interface ShapContribution {
  feature: string;
  impact: number;
  direction: "increases_risk" | "reduces_risk";
}

export interface ShapExplanation {
  base_value: number;
  contributions: ShapContribution[];
  top_factors: ShapContribution[];
  method: string;
  model_name: string;
  model_version: string;
}
export interface TransactionAIAnalysis {
  status: "completed" | "partial" | "unavailable";

  fraudPrediction?: number;
  fraudProbability?: number;
  fraudModelVersion?: string;

  amlPrediction?: number;
  amlProbability?: number;
  amlModelVersion?: string;

  anomalyPrediction?: number;
  isAnomaly?: boolean;
  anomalyScore?: number;
  anomalyModelVersion?: string;

  fraudExplanation?: ShapExplanation;
  amlExplanation?: ShapExplanation;

  analyzedAt?: string;
}
export interface ShapContribution {
  feature: string;
  impact: number;
  direction: "increases_risk" | "reduces_risk";
}

export interface ShapExplanation {
  base_value: number;
  contributions: ShapContribution[];
  top_factors: ShapContribution[];
  method: string;
  model_name: string;
  model_version: string;
}

interface BackendAssessment {
  transaction: string | { _id: string };
  riskScore: number;
  riskLevel: BackendRisk;
  recommendation: string;
  modelVersion?: string;
 aiAnalysis?: {
  status: "completed" | "partial" | "unavailable";
  fraudProbability?: number;
  amlProbability?: number;
  isAnomaly?: boolean;
  anomalyScore?: number;
  fraudExplanation?: ShapExplanation;
  amlExplanation?: ShapExplanation;
  analyzedAt?: string;
  fraudModelVersion?: string;
  amlModelVersion?: string;
};
}

interface TransactionResponse {
  transactions: BackendTransaction[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface FraudResponse {
  assessments: BackendAssessment[];
}
export interface AccountOption {
  _id: string;
  accountNumber: string;
  accountType: string;
  currency: string;
  status: string;
  customer?: {
    fullName?: string;
    customerCode?: string;
  } | string;
}

interface AccountsResponse {
  accounts: AccountOption[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

type CreateTransactionPayload = {
  amount: string;
  idempotencyKey: string;
  description?: string;
  accountId?: string;
  fromAccountId?: string;
  toAccountId?: string;
};


export type TransactionRow = {
  id: string;
  customer: string;
  account: string;
  amount: number;
  channel: string;
  country: string;
  score: number | null;
  risk: "Low" | "Medium" | "High" | "Critical" | "Pending";
  status: "Completed" | "Pending";
  date: string;
  description: string;
  recommendation?: string;
  rulesModelVersion?: string;
  aiAnalysis?: TransactionAIAnalysis;
};

const riskLabels: Record<BackendRisk, TransactionRow["risk"]> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

function getRecordId(
  value: string | { _id: string } | undefined | null
): string | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? value : value._id;
}

function mapTransaction(
  transaction: BackendTransaction,
  assessment?: BackendAssessment
): TransactionRow {
  const accountValue =
    transaction.sourceAccount ?? transaction.destinationAccount;

  const account =
    accountValue && typeof accountValue === "object"
      ? accountValue
      : undefined;

  const customer =
    account?.customer && typeof account.customer === "object"
      ? account.customer
      : undefined;

  const initiatedBy =
    transaction.initiatedBy &&
    typeof transaction.initiatedBy === "object"
      ? transaction.initiatedBy
      : undefined;

  return {
    id: transaction.transactionReference,
    customer: customer?.fullName ?? initiatedBy?.name ?? "Not available",
    account: account?.accountNumber ?? "Not available",
    amount: transaction.amountMinor / 100,
    channel: "Not recorded",
    country: customer?.country ?? "Not recorded",
    score: assessment?.riskScore ?? null,
    risk: assessment ? riskLabels[assessment.riskLevel] : "Pending",
    status: transaction.status === "completed" ? "Completed" : "Pending",
    date: transaction.createdAt,
    description: transaction.description ?? transaction.type,
    recommendation: assessment?.recommendation,
    rulesModelVersion: assessment?.modelVersion,
    aiAnalysis: assessment?.aiAnalysis,
  };
}

export const transactionService = {
  list: async (): Promise<TransactionRow[]> => {
    const [transactionResponse, fraudResponse] = await Promise.all([
      api.get<{ data: TransactionResponse }>("/transactions", {
        params: { page: 1, limit: 100 },
      }),
      api.get<{ data: FraudResponse }>("/fraud", {
        params: { page: 1, limit: 100 },
      }),
    ]);

    const transactions = transactionResponse.data.data.transactions;
    const assessments = fraudResponse.data.data.assessments;

    const assessmentMap = new Map(
      assessments.map((assessment) => [
        getRecordId(assessment.transaction),
        assessment,
      ])
    );

    return transactions.map((transaction) =>
      mapTransaction(transaction, assessmentMap.get(transaction._id))
    );
  },

  get: async (id: string) =>
    (await api.get(`/transactions/${id}`)).data.data,
  getAccounts: async (): Promise<AccountOption[]> => {
  const response = await api.get<{ data: AccountsResponse }>(
    "/accounts",
    {
      params: {
        page: 1,
        limit: 100,
        status: "active",
      },
    }
  );

  return response.data.data.accounts;
},

create: async (
  type: "deposit" | "withdrawal" | "transfer",
  payload: CreateTransactionPayload
) => {
  const endpoints = {
    deposit: "/transactions/deposit",
    withdrawal: "/transactions/withdrawal",
    transfer: "/transactions/transfer",
  };

  return (
    await api.post(endpoints[type], payload)
  ).data;
},
};
