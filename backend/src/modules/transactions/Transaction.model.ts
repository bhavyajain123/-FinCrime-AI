
import mongoose, {Schema, Document} from "mongoose";
export type TransactionType = "deposit" | "withdrawal" | "transfer";

export interface ITransaction extends Document {
  transactionReference: string;
  idempotencyKey: string;
  type: TransactionType;
  sourceAccount?: mongoose.Types.ObjectId;
  destinationAccount?: mongoose.Types.ObjectId;
  amountMinor: number;
  currency: string;
  status: "completed";
  description?: string;
  initiatedBy: mongoose.Types.ObjectId;
}

const transactionSchema = new Schema<ITransaction>(
  {
    transactionReference: {
      type: String,
      required: true,
      unique: true
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true
    },
    type: {
      type: String,
      enum: ["deposit", "withdrawal", "transfer"],
      required: true
    },
    sourceAccount: {
      type: Schema.Types.ObjectId,
      ref: "Account"
    },
    destinationAccount: {
      type: Schema.Types.ObjectId,
      ref: "Account"
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Amount must be a safe integer"
      }
    },
    currency: {
      type: String,
      required: true,
      default: "INR"
    },
    status: {
      type: String,
      enum: ["completed"],
      default: "completed"
    },
    description: {
      type: String,
      trim: true,
      maxlength: 250
    },
    initiatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  {
    timestamps: true
  }
);

transactionSchema.index({ createdAt: -1 });
transactionSchema.index({ sourceAccount: 1, createdAt: -1 });
transactionSchema.index({ destinationAccount: 1, createdAt: -1 });

const Transaction = mongoose.model<ITransaction>(
  "Transaction",
  transactionSchema
);

export default Transaction;
