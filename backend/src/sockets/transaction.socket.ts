import { publishSocketEvent } from "./socket.publisher.js";
import type { TransactionEventPayload } from "../types/transaction.types.js";

export const emitTransactionCompleted = (
  payload: TransactionEventPayload
) => {
  void publishSocketEvent(
    "transaction:completed",
    ["role:admin", "role:analyst", "role:investigator"],
    payload
  );
};