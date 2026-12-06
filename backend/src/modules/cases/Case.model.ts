import mongoose, {Schema, Types, type Model} from "mongoose";

export type CaseStatus =| "open"| "under_review"| "resolved"| "closed";
export type CasePriority = "high" | "critical";

export type EvidenceType =| "document"| "screenshot"| "statement"| "other";

export type ReportType = "SAR" | "STR";

export type ReportStatus =
  | "draft"
  | "under_review"
  | "approved"
  | "rejected";

interface ICaseReport {
  reportNumber: string;
  reportType: ReportType;
  status: ReportStatus;
  subject: string;
  narrative: string;
  suspiciousActivity: string;
  supportingFacts: string[];
  generatedByAI: boolean;
  createdBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewNote?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}


interface ICaseNote {author: Types.ObjectId;message: string;createdAt: Date;}

interface ICaseEvidence {
  uploadedBy: Types.ObjectId;
  title: string;
  evidenceType: EvidenceType;
  description?: string;
  referenceUrl?: string;
  originalName?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  createdAt: Date;
}

interface IStatusHistory {
  fromStatus: CaseStatus | null;
  toStatus: CaseStatus;
  changedBy: Types.ObjectId;
  note?: string;
  changedAt: Date;
}

interface IAuditEntry {
  
action:
  | "case_created"
  | "assigned"
  | "status_changed"
  | "note_added"
  | "evidence_added"
  | "report_generated"
  | "report_submitted_for_review"
  | "report_approved"
  | "report_rejected";

  performedBy: Types.ObjectId;
  details: string;
  createdAt: Date;
}

export interface IInvestigationCase {
  caseNumber: string;
  assessment: Types.ObjectId;
  transaction: Types.ObjectId;
  assignedTo: Types.ObjectId | null;
  status: CaseStatus;
  priority: CasePriority;
  riskLevel: CasePriority;
  riskScore: number;
  summary: string;
  notes: ICaseNote[];
  evidence: ICaseEvidence[];
  statusHistory: IStatusHistory[];
  auditTrail: IAuditEntry[];
  createdBy: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;

reports: ICaseReport[];

}

const noteSchema = new Schema<ICaseNote>({
  author: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const evidenceSchema = new Schema<ICaseEvidence>({
  uploadedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },
  evidenceType: {
    type: String,
    enum: ["document", "screenshot", "statement", "other"],
    required: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000
  },
  referenceUrl: {
    type: String,
    trim: true
  },
  originalName: {
  type: String,
  trim: true
},
fileName: {
  type: String,
  trim: true
},
mimeType: {
  type: String,
  trim: true
},
fileSize: {
  type: Number,
  min: 0
},
  createdAt: {
    type: Date,
    default: Date.now
  }
});


const caseReportSchema = new Schema<ICaseReport>(
  {
    reportNumber: {
      type: String,
      required: true
    },
    reportType: {
      type: String,
      enum: ["SAR", "STR"],
      required: true
    },
    status: {
      type: String,
      enum: ["draft", "under_review", "approved", "rejected"],
      default: "draft"
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    narrative: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000
    },
    suspiciousActivity: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000
    },
    supportingFacts: {
      type: [String],
      default: []
    },
    generatedByAI: {
      type: Boolean,
      default: false
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User"
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 2000
    },
    reviewedAt: Date
  },
  { timestamps: true }
);


const statusHistorySchema = new Schema<IStatusHistory>({
  fromStatus: {
    type: String,
    default: null
  },
  toStatus: {
    type: String,
    enum: ["open", "under_review", "resolved", "closed"],
    required: true
  },
  changedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  note: String,
  changedAt: {
    type: Date,
    default: Date.now
  }
});

const auditEntrySchema = new Schema<IAuditEntry>({
  action: {
    type: String,
    enum: [
      "case_created",
      "assigned",
      "status_changed",
      "note_added",
      "evidence_added",
      "report_generated",
"report_submitted_for_review",
"report_approved",
"report_rejected"
    ],
    required: true
  },
  performedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  details: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const caseSchema = new Schema<IInvestigationCase>(
  {
    caseNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    assessment: {
      type: Schema.Types.ObjectId,
      ref: "FraudAssessment",
      required: true,
      unique: true
    },
    transaction: {
      type: Schema.Types.ObjectId,
      ref: "Transaction",
      required: true
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    status:{
      type: String,
      enum: ["open", "under_review", "resolved", "closed"],
      default: "open"
    },
    priority:{
      type: String,
      enum: ["high", "critical"],
      required: true
    },
    riskLevel:{
      type: String,
      enum: ["high", "critical"],
      required: true
    },
    riskScore:{
      type: Number,
      min: 0,
      max: 100,
      required: true
    },
    summary:{
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    notes:{
      type: [noteSchema],
      default: []
    },
    evidence:{
      type: [evidenceSchema],
      default: []
    },
    reports: {
  type: [caseReportSchema],
  default: []
},
    statusHistory:{
      type: [statusHistorySchema],
      default: []
    },
    auditTrail:{
      type: [auditEntrySchema],
      default: []
    },
    createdBy:{
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  {timestamps: true}
);

caseSchema.index({ status: 1, priority: -1, createdAt: -1 });
caseSchema.index({ assignedTo: 1, status: 1 });

const InvestigationCase =
  (mongoose.models.InvestigationCase as
    | Model<IInvestigationCase>
    | undefined) ??
  mongoose.model<IInvestigationCase>(
    "InvestigationCase",
    caseSchema
  );

export default InvestigationCase;