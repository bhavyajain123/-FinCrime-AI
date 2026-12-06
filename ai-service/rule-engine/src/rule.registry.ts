
import { detectStructuring } from "./rules/structuring.rule";
import { detectVelocity } from "./rules/velocity.rule";
import { detectRapidTransfers } from "./rules/rapid-transfer.rule";
import { detectDormantAccountActivity } from "./rules/dormant-account.rule";

export const RULE_REGISTRY = {
  structuring: detectStructuring,
  velocity: detectVelocity,
  rapidTransfer: detectRapidTransfers,
  dormantAccount: detectDormantAccountActivity
};
