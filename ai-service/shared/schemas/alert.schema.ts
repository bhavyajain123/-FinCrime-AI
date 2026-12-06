
import { z } from "zod";

export const AlertSchema = z.object({
  alertId: z.string(),
  transactionId: z.string(),
  customerId: z.string(),
  alertType: z.string(),
  riskScore: z.number().min(0).max(100),
  riskLevel: z.enum([
    "LOW",
    "MEDIUM",
    "HIGH",
    "CRITICAL"
  ]),
  status: z.enum([
    "OPEN",
    "UNDER_REVIEW",
    "RESOLVED"
  ]),
  createdAt: z.string().datetime()
});
