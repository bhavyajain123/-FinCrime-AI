
db = db.getSiblingDB("financial_crime");

db.transactions.createIndex(
  { transactionId: 1 },
  { unique: true }
);

db.transactions.createIndex(
  { customerId: 1, timestamp: -1 }
);

db.accounts.createIndex(
  { accountId: 1 },
  { unique: true }
);

db.alerts.createIndex(
  { alertId: 1 },
  { unique: true }
);

db.alerts.createIndex(
  { status: 1, createdAt: -1 }
);
