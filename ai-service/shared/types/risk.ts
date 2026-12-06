
export interface RiskAssessment {
  transactionId: string;
  fraudProbability: number;
  anomalyRisk: number;
  amlProbability: number;
  riskScore: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  reasons: string[];
}
