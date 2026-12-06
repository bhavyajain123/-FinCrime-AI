import {detectStructuring} from "../src/rules/structuring.rule";
import { detectDormantAccountActivity } from "../src/rules/dormant-account.rule";
import{detectCircularTransfers} from "../src/rules/circular-transfer.rule";
const baseTransaction = {
  transactionId: "TX001",
  customerId: "C001",
  accountId: "A001",
  amount: 90000,
  timestamp: "2026-01-01T10:00:00.000Z",
  accountDormant: false
};

describe("Rule Engine", () => {
  test("detects configured structuring pattern", () => {
    const transactions = [1, 2, 3].map(
      (_, index) => ({
        ...baseTransaction,
        transactionId: `TX00${index + 1}`
      })
    );

    expect(
      detectStructuring(transactions).triggered
    ).toBe(true);
  });

  test("detects dormant account activity", () => {
    const result = detectDormantAccountActivity([
      {
        ...baseTransaction,
        accountDormant: true
      }
    ]);

    expect(result.triggered).toBe(true);
  });

  test("detects a circular transfer", () => {
    const cycles = detectCircularTransfers([
      { senderAccount: "A", receiverAccount: "B" },
      { senderAccount: "B", receiverAccount: "C" },
      { senderAccount: "C", receiverAccount: "A" }
    ]);

    expect(cycles.length).toBeGreaterThan(0);
  });
});