import { z } from "zod";

const entityTypes = [
  "customer",
  "account",
  "transaction",
  "fraud_assessment",
  "aml_review",
] as const;

export const graphParamsSchema = z.object({
  entityType: z.enum(entityTypes),
  entityId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid entity ID"),
});

export const graphQuerySchema = z.object({
  depth: z.coerce.number().int().min(1).max(3).default(2),
});