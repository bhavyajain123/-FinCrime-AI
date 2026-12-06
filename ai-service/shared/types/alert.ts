
export interface Alert {
  alertId: string;
  transactionId: string;
  customerId: string;
  alertType: string;
  riskScore: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED";
  createdAt: string;
}
