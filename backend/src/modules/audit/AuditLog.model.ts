
import mongoose, {Schema, Document, Types} from "mongoose";

export type AuditAction =
  | "created"
  | "updated"
  | "deleted"
  | "assigned"
  | "status_changed"
  | "login"
  | "logout"
  | "reviewed"
  | "exported"
  | "other";

export type AuditEntity =
  | "user"
  | "customer"
  | "account"
  | "transaction"
  | "fraud_assessment"
  | "case"
  | "alert"
  | "aml_review"
  | "sar_report"
  | "report"
  | "system";

export interface IAuditLog extends Document {
  actor: Types.ObjectId;
  action: AuditAction;
  entityType: AuditEntity;
  entityId?: Types.ObjectId;
  description: string;

  changes?: {
    field: string;
    oldValue?: string;
    newValue?: string;
  }[];

  ipAddress?: string;
  userAgent?: string;

  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actor: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "deleted",
        "assigned",
        "status_changed",
        "login",
        "logout",
        "reviewed",
        "exported",
        "other",
      ],
      required: true,
      immutable: true,
    },

    entityType: {
      type: String,
      enum: [
        "user",
        "customer",
        "account",
        "transaction",
        "fraud_assessment",
        "case",
        "alert",
        "aml_review",
        "sar_report",
        "report",
        "system",
      ],
      required: true,
      immutable: true,
    },

    entityId: {
      type: Schema.Types.ObjectId,
      immutable: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      immutable: true,
    },

    changes: [
      {
        _id: false,

        field: {
          type: String,
          required: true,
        },

        oldValue: {
          type: String,
        },

        newValue: {
          type: String,
        },
      },
    ],

    ipAddress: {
      type: String,
      maxlength: 100,
      immutable: true,
    },

    userAgent: {
      type: String,
      maxlength: 500,
      immutable: true,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
  }
);

auditLogSchema.index({
  entityType: 1,
  entityId: 1,
  createdAt: -1,
});

auditLogSchema.index({
  actor: 1,
  createdAt: -1,
});

auditLogSchema.index({
  action: 1,
  createdAt: -1,
});

const AuditLog = mongoose.model<IAuditLog>(
  "AuditLog",
  auditLogSchema
);

export default AuditLog;
