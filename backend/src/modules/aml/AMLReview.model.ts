import mongoose,{Schema,Document, Types} from "mongoose";
export type AMLRiskLevel= "low"|"medium"|"high"|"critical";

export type AMLReviewStatus= |"open"|"under_review"|"escalated"|"cleared"|"closed";
export type AMLTriggerType =| "transaction_monitoring"| "customer_risk"| "unusual_pattern"| "manual";

export interface IAMLReview extends Document{
   reviewNumber: string;
customer: Types.ObjectId;
   account?: Types.ObjectId;
    transactions: Types.ObjectId[];
  alert?: Types.ObjectId;
  triggerType: AMLTriggerType;
    description: string;
   riskScore: number;
  riskLevel: AMLRiskLevel;
  reasons: string[];
  status: AMLReviewStatus;
    assignedTo?: Types.ObjectId;
   createdBy?: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewNote?: string;
  reviewedAt?: Date;
}
const amlReviewSchema = new Schema<IAMLReview>(
  {reviewNumber: {type: String,
      required: true,
      unique: true,
      trim: true,
    },

    customer:{type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    account: {
      type: Schema.Types.ObjectId,
      ref: "Account",
    },

    transactions: [{
      type: Schema.Types.ObjectId,
      ref: "Transaction",
    }],

    alert: {
      type: Schema.Types.ObjectId,
      ref: "Alert",
    },

    triggerType: {
      type: String,
      enum: [
        "transaction_monitoring",
        "customer_risk",
        "unusual_pattern",
        "manual",
      ],
      required: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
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
      index: true,
    },

    reasons: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: [
        "open",
        "under_review",
        "escalated",
        "cleared",
        "closed",
      ],
      default: "open",
      index: true,
    },

    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    reviewNote: {
      type: String,
      trim: true,
      maxlength: 1000,
    },

    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

amlReviewSchema.index({
  customer: 1,
  status: 1,
  createdAt: -1,
});

amlReviewSchema.index({
  assignedTo: 1,
  status: 1,
});

const AMLReview = mongoose.model<IAMLReview>(
  "AMLReview",
  amlReviewSchema
);
export default AMLReview;
