
import mongoose, {Schema, Document} from "mongoose";

export type AccountType = "savings" | "current" | "business";
export type AccountStatus = "active" | "frozen" | "closed";

export interface IAccount extends Document {
  accountNumber: string;
  customer: mongoose.Types.ObjectId;
  accountType: AccountType;
  currency: string;
  balanceMinor: number;
  balance: number;
  status: AccountStatus;
  branch?: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  closedAt?: Date;
}

const accountSchema = new Schema<IAccount>(
  {
    accountNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true
    },

    customer: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true
    },

    accountType: {
      type: String,
      enum: ["savings", "current", "business"],
      required: true
    },

    currency: {
      type: String,
      required: true,
      default: "INR",
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3
    },

    balanceMinor: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Balance must be a safe integer"
      }
    },

    status: {
      type: String,
      enum: ["active", "frozen", "closed"],
      default: "active"
    },

    branch: {
      type: String,
      trim: true,
      maxlength: 100
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User"
    },

    closedAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);


accountSchema.virtual("balance").get(function () {
  if (typeof this.balanceMinor !== "number") {
    return undefined;
  }

  return this.balanceMinor / 100;
});


accountSchema.index({ customer: 1, status: 1 });
accountSchema.index({ status: 1, createdAt: -1 });

const Account = mongoose.model<IAccount>(
  "Account",
  accountSchema
);

export default Account;
