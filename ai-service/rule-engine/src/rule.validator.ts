
export interface RuleResult {
  ruleId: string;
  triggered: boolean;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  reason: string;
}

export function validateRuleResult(
  result: RuleResult
): boolean {
  return (
    typeof result.ruleId === "string" &&
    typeof result.triggered === "boolean" &&
    ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(
      result.severity
    ) &&
    typeof result.reason === "string"
  );
}
