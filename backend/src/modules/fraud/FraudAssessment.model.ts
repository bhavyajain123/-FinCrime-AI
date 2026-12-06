
import mongoose, { Schema, Document } from "mongoose";

export type FraudRiskLevel =
  | "low"
  | "medium"
  | "high"
  | "critical";

export type FraudRecommendation =
  | "monitor"
  | "review"
  | "escalate";

export type AiAnalysisStatus =
  | "completed"
  | "partial"
  | "unavailable";

export interface IFraudFactor {
  code: string;
  description: string;
  points: number;
}

export interface IShapContribution {
  feature: string;
  impact: number;
  direction: "increases_risk" | "reduces_risk";
}

export interface IShapExplanation {
  base_value: number;
  contributions: IShapContribution[];
  top_factors: IShapContribution[];
  method: string;
  model_name: string;
  model_version: string;
}

export interface IAiAnalysis {
  status: AiAnalysisStatus;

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

  fraudExplanation?: IShapExplanation;
  amlExplanation?: IShapExplanation;

  analyzedAt: Date;
}

export interface IFraudAssessment extends Document {
  transaction: mongoose.Types.ObjectId;
  transactionReference: string;
  riskScore: number;
  riskLevel: FraudRiskLevel;
  recommendation: FraudRecommendation;
  factors: IFraudFactor[];
  detectionMethod: "rules";
  modelVersion: string;
  assessedAt: Date;
  aiAnalysis?: IAiAnalysis;
}

const factorSchema = new Schema<IFraudFactor>(
  {
    code: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    points: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
  },
  { _id: false }
);

const shapContributionSchema = new Schema<IShapContribution>(
  {
    feature: {
      type: String,
      required: true,
    },
    impact: {
      type: Number,
      required: true,
    },
    direction: {
      type: String,
      enum: ["increases_risk", "reduces_risk"],
      required: true,
    },
  },
  { _id: false }
);

const shapExplanationSchema = new Schema<IShapExplanation>(
  {
    base_value: {
      type: Number,
      required: true,
    },
    contributions: {
      type: [shapContributionSchema],
      default: [],
    },
    top_factors: {
      type: [shapContributionSchema],
      default: [],
    },
    method: {
      type: String,
      required: true,
    },
    model_name: {
      type: String,
      required: true,
    },
    model_version: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const aiAnalysisSchema = new Schema<IAiAnalysis>(
  {
    status: {
      type: String,
      enum: ["completed", "partial", "unavailable"],
      required: true,
    },

    fraudPrediction: {
      type: Number,
      enum: [0, 1],
    },
    fraudProbability: {
      type: Number,
      min: 0,
      max: 1,
    },
    fraudModelVersion: String,

    amlPrediction: {
      type: Number,
      enum: [0, 1],
    },
    amlProbability: {
      type: Number,
      min: 0,
      max: 1,
    },
    amlModelVersion: String,

    anomalyPrediction: {
      type: Number,
      enum: [-1, 1],
    },
    isAnomaly: Boolean,
    anomalyScore: Number,
    anomalyModelVersion: String,

    fraudExplanation: {
      type: shapExplanationSchema,
      default: undefined,
    },
    amlExplanation: {
      type: shapExplanationSchema,
      default: undefined,
    },

    analyzedAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const fraudAssessmentSchema = new Schema<IFraudAssessment>(
  {
    transaction: {
      type: Schema.Types.ObjectId,
      ref: "Transaction",
      required: true,
      unique: true,
    },
    transactionReference: {
      type: String,
      required: true,
      index: true,
    },
    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    riskLevel: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      required: true,
    },
    recommendation: {
      type: String,
      enum: ["monitor", "review", "escalate"],
      required: true,
    },
    factors: {
      type: [factorSchema],
      default: [],
    },
    aiAnalysis: {
      type: aiAnalysisSchema,
      default: undefined,
    },
    detectionMethod: {
      type: String,
      enum: ["rules"],
      default: "rules",
    },
    modelVersion: {
      type: String,
      default: "rules-v1",
    },
    assessedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

fraudAssessmentSchema.index({
  riskLevel: 1,
  assessedAt: -1,
});

const FraudAssessment = mongoose.model<IFraudAssessment>(
  "FraudAssessment",
  fraudAssessmentSchema
);

export default FraudAssessment;
