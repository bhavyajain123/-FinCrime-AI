import type { TransactionType, ITransaction } from "../modules/transactions/Transaction.model.js";

export type {TransactionType};
export type TransactionStatus= ITransaction["status"];

export interface TransactionJobPayload{
    transactionId:string;
    actorId?: string;
}
export interface TransactionEventPayload{
     transactionId: string;
  transactionReference: string;
  type: TransactionType;
  amountMinor: number;
  currency: string;
  status: TransactionStatus;
  createdAt: string;
}