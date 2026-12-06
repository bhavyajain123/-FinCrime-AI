
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

interface TransactionFeatures {
  transaction_id: string;
  amount: number;
  transaction_type: string;
  channel: string;
  country: string;
}

interface FraudResponse {
  prediction: number;
  fraud_probability: number;
  model_version?: string;
}

interface AMLResponse {
  prediction: number;
  aml_probability: number;
  model_version?: string;
}

interface AnomalyResponse {
  prediction: number;
  is_anomaly: boolean;
  anomaly_score: number;
  model_version?: string;
}
interface ShapContribution {
  feature: string;
  impact: number;
  direction: "increases_risk" | "reduces_risk";
}

interface ShapExplanation {
  base_value: number;
  contributions: ShapContribution[];
  top_factors: ShapContribution[];
  method: string;
  model_name: string;
  model_version: string;
}

interface ExplanationResponse {
  success: boolean;
  transaction_id: string;
  model_type: "fraud" | "aml";
  explanation: ShapExplanation;
}

export interface AiAnalysisResult {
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

  analyzedAt: Date;
}

async function requestPrediction<T>(
  endpoint: string,
  payload: TransactionFeatures
): Promise<T> {
  const baseUrl = env.AI_SERVICE_URL.replace(/\/+$/, "");

  const response = await fetch(
    `${baseUrl}/api/v1/${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `AI ${endpoint} returned HTTP ${response.status}`
    );
  }

  return response.json() as Promise<T>;
}

export const analyzeTransactionWithAI = async (
  payload: TransactionFeatures
): Promise<AiAnalysisResult> => {
const [
  fraud,
  aml,
  anomaly,
  fraudExplanation,
  amlExplanation,
] = await Promise.allSettled([
  requestPrediction<FraudResponse>("fraud/predict", payload),
  requestPrediction<AMLResponse>("aml/detect", payload),
  requestPrediction<AnomalyResponse>("anomaly/detect", payload),

  requestPrediction<ExplanationResponse>(
    "explainability/fraud",
    payload
  ),

  requestPrediction<ExplanationResponse>(
    "explainability/aml",
    payload
  ),
]);

  const successfulCount = [fraud, aml, anomaly].filter(
    (result) => result.status === "fulfilled"
  ).length;

  const result: AiAnalysisResult = {
    status:
      successfulCount === 3
        ? "completed"
        : successfulCount > 0
          ? "partial"
          : "unavailable",
    analyzedAt: new Date(),
  };

  if (fraud.status === "fulfilled") {
    result.fraudPrediction = fraud.value.prediction;
    result.fraudProbability = fraud.value.fraud_probability;
    result.fraudModelVersion = fraud.value.model_version;
  } else {
    logger.warn("AI fraud prediction failed", {
      error: String(fraud.reason),
    });
  }

  if (aml.status === "fulfilled") {
    result.amlPrediction = aml.value.prediction;
    result.amlProbability = aml.value.aml_probability;
    result.amlModelVersion = aml.value.model_version;
  } else {
    logger.warn("AI AML prediction failed", {
      error: String(aml.reason),
    });
  }

  if (anomaly.status === "fulfilled") {
    result.anomalyPrediction = anomaly.value.prediction;
    result.isAnomaly = anomaly.value.is_anomaly;
    result.anomalyScore = anomaly.value.anomaly_score;
    result.anomalyModelVersion = anomaly.value.model_version;
  } else {
    logger.warn("AI anomaly prediction failed", {
      error: String(anomaly.reason),
    });
  }

if (
  fraudExplanation.status === "fulfilled" &&
  fraudExplanation.value.success
) {
  result.fraudExplanation =
    fraudExplanation.value.explanation;
} else {
  logger.warn("Fraud SHAP explanation failed", {
    error:
      fraudExplanation.status === "rejected"
        ? String(fraudExplanation.reason)
        : "Explanation response was unsuccessful",
  });
}

if (
  amlExplanation.status === "fulfilled" &&
  amlExplanation.value.success
) {
  result.amlExplanation =
    amlExplanation.value.explanation;
} else {
  logger.warn("AML SHAP explanation failed", {
    error:
      amlExplanation.status === "rejected"
        ? String(amlExplanation.reason)
        : "Explanation response was unsuccessful",
  });
}



  return result;
};
