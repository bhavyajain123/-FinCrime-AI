
import { randomUUID } from "crypto";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const outputDirectory = join(
  process.cwd(),
  "datasets",
  "transactions"
);

mkdirSync(outputDirectory, { recursive: true });

const transactions = Array.from(
  { length: 100 },
  (_, index) => ({
    transactionId: `TXN_${index + 1}`,
    eventId: randomUUID(),
    customerId: `CUST_${(index % 20) + 1}`,
    accountId: `ACC_${(index % 20) + 1}`,
    amount: Math.round(Math.random() * 100000),
    currency: "INR",
    transactionType: "transfer",
    timestamp: new Date().toISOString()
  })
);

const headers = Object.keys(transactions[0]);

const csv = [
  headers.join(","),
  ...transactions.map(transaction =>
    headers.map(
      key => JSON.stringify(
        transaction[key as keyof typeof transaction]
      )
    ).join(",")
  )
].join("\n");

writeFileSync(
  join(outputDirectory, "demo_transactions.csv"),
  csv
);

console.log("100 demo transactions generated");
