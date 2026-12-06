import {z} from "zod";
const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const createAuditLogSchema = z.object({
  action: z.enum([
    "created",
    "updated",
    "deleted",
    "assigned",
    "status_changed",
    "login",
    "logout",
    "reviewed",
    "exported",
    "other",
  ]),

  entityType: z.enum([
    "user",
    "customer",
    "account",
    "transaction",
    "fraud_assessment",
    "case",
    "alert",
    "aml_review",
    "report",
     "sar_report",
    "system",
  ]),

  entityId: objectIdSchema.optional(),

  description: z
    .string()
    .trim()
    .min(5, "Description must contain at least 5 characters")
    .max(500, "Description cannot exceed 500 characters"),

  changes: z
    .array(
      z.object({
        field: z.string().trim().min(1).max(100),

        oldValue: z.string().max(500).optional(),

        newValue: z.string().max(500).optional(),
      })
    )
    .max(50)
    .optional(),
});

export const auditLogIdSchema = z.object({
  auditId: objectIdSchema,
});

export type CreateAuditLogInput = z.infer<
  typeof createAuditLogSchema
>;