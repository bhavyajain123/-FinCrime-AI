
import mongoose, {Schema, Document, Types} from "mongoose";

export type SARReportType = "SAR" | "STR";
export type SARReportStatus =
  | "draft"
  | "under_review"
  | "approved"
  | "rejected";

export interface ISARNarrative {
  executive_summary: string;
  customer_profile: string;
  account_activity: string;
  suspicious_activity: string;
  transaction_analysis: string;
  risk_indicators: string[];
  supporting_facts: string[];
  missing_information: string[];
  analyst_review_notes: string[];
}

export interface ISARReport extends Document {
  reportNumber: string;
  amlReview: Types.ObjectId;
  reportType: SARReportType;
  narrative: ISARNarrative;

  status: SARReportStatus;

  generatedByModel?: string;
  generatedAt?: Date;

  createdBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewNote?: string;
  reviewedAt?: Date;
  submittedAt?: Date;
    createdAt: Date;
  updatedAt: Date;
}

const narrativeSchema = new Schema<ISARNarrative>(
  {
    executive_summary: { type: String, required: true },
    customer_profile: { type: String, required: true },
    account_activity: { type: String, required: true },
    suspicious_activity: { type: String, required: true },
    transaction_analysis: { type: String, required: true },

    risk_indicators: { type: [String], default: [] },
    supporting_facts: { type: [String], default: [] },
    missing_information: { type: [String], default: [] },
    analyst_review_notes: { type: [String], default: [] },
  },
  { _id: false }
);

const sarReportSchema = new Schema<ISARReport>(
  {
    reportNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    amlReview: {
      type: Schema.Types.ObjectId,
      ref: "AMLReview",
      required: true,
      index: true,
    },

    reportType: {
      type: String,
      enum: ["SAR", "STR"],
      required: true,
    },

    narrative: {
      type: narrativeSchema,
      required: true,
    },

    status: {
      type: String,
      enum: ["draft", "under_review", "approved", "rejected"],
      default: "draft",
      index: true,
    },

    generatedByModel: {
      type: String,
      trim: true,
    },

    generatedAt: Date,

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    reviewNote: {
      type: String,
      trim: true,
      maxlength: 2000,
    },

    reviewedAt: Date,
    submittedAt: Date,
  },
  {
    timestamps: true,
  }
);

sarReportSchema.index({
  amlReview: 1,
  createdAt: -1,
});

sarReportSchema.index({
  createdBy: 1,
  status: 1,
});

const SARReport = mongoose.model<ISARReport>(
  "SARReport",
  sarReportSchema
);

export default SARReport;
