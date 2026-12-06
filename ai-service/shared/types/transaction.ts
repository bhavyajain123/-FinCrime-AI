
export interface Transaction {
  transactionId: string;
  customerId: string;
  accountId: string;
  amount: number;
  currency: string;
  transactionType: string;
  timestamp: string;
  merchantId?: string;
  channel?: string;
  country?: string;
}

export interface TransactionEvent {
  eventId: string;
  eventType: "TRANSACTION_CREATED";
  transaction: Transaction;
}
