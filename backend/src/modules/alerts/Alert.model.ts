
import mongoose, {Schema, Document, Types} from "mongoose";

export type AlertCategory =| "fraud"| "aml"| "transaction"| "account"| "customer"| "system";
export type AlertSeverity = "low" | "medium" | "high" | "critical";
export type AlertStatus =| "open"| "acknowledged"| "investigating"| "resolved"| "false_positive";
export type AlertSourceType =| "transaction"| "customer"| "account"| "case"| "system"| "manual";

export interface IAlert extends Document {
  alertNumber: string;
  title: string;
  message: string;
  category: AlertCategory;
  severity: AlertSeverity;
  status: AlertStatus;

  sourceType?: AlertSourceType;
  sourceId?: Types.ObjectId;

  assignedTo?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  resolvedBy?: Types.ObjectId;

  resolutionNote?: string;
  resolvedAt?: Date;
}

const alertSchema = new Schema<IAlert>(
  {
    alertNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    category: {
      type: String,
      enum: ["fraud", "aml", "transaction", "account", "customer", "system"],
      required: true,
      index: true,
    },

    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      required: true,
      default: "medium",
    },

    status: {
      type: String,
      enum: [
        "open",
        "acknowledged",
        "investigating",
        "resolved",
        "false_positive",
      ],
      default: "open",
      index: true,
    },

    sourceType: {
      type: String,
      enum: [
        "transaction",
        "customer",
        "account",
        "case",
        "system",
        "manual",
      ],
    },

    sourceId: {type: Schema.Types.ObjectId,},
    assignedTo: {type: Schema.Types.ObjectId,ref: "User",},
    createdBy: {type: Schema.Types.ObjectId,ref: "User",},

    resolvedBy: {type: Schema.Types.ObjectId,ref: "User",},

    resolutionNote: {type: String,trim: true,maxlength: 1000, },

    resolvedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

alertSchema.index({ status: 1, severity: 1, createdAt: -1 });
alertSchema.index({ assignedTo: 1, status: 1 });

const Alert = mongoose.model<IAlert>("Alert", alertSchema);

export default Alert;
