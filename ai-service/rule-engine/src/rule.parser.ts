
import { z } from "zod";

export const TransactionSchema = z.object({
  transactionId: z.string().min(1),
  customerId: z.string().min(1),
  accountId: z.string().min(1),
  amount: z.number().positive(),
  timestamp: z.string().datetime(),
  accountDormant: z.boolean().default(false)
});

export type Transaction = z.infer<
  typeof TransactionSchema
>;

export function parseTransaction(
  input: unknown
): Transaction {
  return TransactionSchema.parse(input);
}
