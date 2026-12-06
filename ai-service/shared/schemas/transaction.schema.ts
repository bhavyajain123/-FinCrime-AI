
import { z } from "zod";

export const TransactionSchema = z.object({
  transactionId: z.string().min(1),
  customerId: z.string().min(1),
  accountId: z.string().min(1),
  amount: z.number().positive(),
  currency: z.string().length(3),
  transactionType: z.string().min(1),
  timestamp: z.string().datetime(),
  merchantId: z.string().optional(),
  channel: z.string().optional(),
  country: z.string().optional()
});

export type TransactionInput =
  z.infer<typeof TransactionSchema>;
