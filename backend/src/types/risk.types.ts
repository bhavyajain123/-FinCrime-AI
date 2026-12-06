import type { FraudRiskLevel, FraudRecommendation, IFraudFactor } from "../modules/fraud/FraudAssessment.model.js";

export type{ FraudRiskLevel, FraudRecommendation,IFraudFactor,};

export interface FraudAssessmentJobPayload{
    transactionId:string;
    actorId?: string;
}

export interface RiskAssessmentResult {
  riskScore: number;
  riskLevel: FraudRiskLevel;
  recommendation: FraudRecommendation;
  factors: IFraudFactor[];
  modelVersion: string;
  detectionMethod: "rules";
}