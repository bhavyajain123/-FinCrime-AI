
import {z} from "zod";

const commonFields = {
  amount: z.string().regex(
    /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/,
    "Enter a valid amount with maximum 2 decimal places"
  ),
  idempotencyKey: z.string().min(12).max(100),
  description: z.string().trim().max(250).optional()
};

const accountId = z.string().regex(
  /^[0-9a-fA-F]{24}$/,
  "Invalid account ID"
);

export const depositSchema = z.object({
  ...commonFields,
  accountId
});

export const withdrawalSchema = z.object({
  ...commonFields,
  accountId
});

export const transferSchema = z.object({
  ...commonFields,
  fromAccountId: accountId,
  toAccountId: accountId
}).refine(
  (data) => data.fromAccountId !== data.toAccountId,
  {
    message: "Source and destination accounts must be different",
    path: ["toAccountId"]
  }
);
