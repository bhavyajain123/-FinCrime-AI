
import { Transaction, parseTransaction } from "./rule.parser";
import { RULE_REGISTRY } from "./rule.registry";
import { validateRuleResult } from "./rule.validator";

export function executeRules(
  input: unknown[]
) {
  const transactions: Transaction[] =
    input.map(parseTransaction);

  const results = Object.entries(
    RULE_REGISTRY
  ).map(([name, rule]) => {
    const result = rule(transactions);

    if (!validateRuleResult(result)) {
      throw new Error(`Invalid rule result: ${name}`);
    }

    return result;
  });

  return {
    totalRules: results.length,
    triggeredRules: results.filter(
      result => result.triggered
    ),
    results
  };
}
