
import {z} from "zod";
const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const createAlertSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must contain at least 3 characters")
    .max(150, "Title cannot exceed 150 characters"),

  message: z
    .string()
    .trim()
    .min(5, "Message must contain at least 5 characters")
    .max(1000, "Message cannot exceed 1000 characters"),

  category: z.enum(["fraud","aml","transaction","account","customer","system",]),
  severity: z
    .enum(["low", "medium", "high", "critical"])
    .default("medium"),

  sourceType: z
    .enum(["transaction","customer","account","case", "system","manual",])
    .optional(),

  sourceId: objectIdSchema.optional(),
});

export const updateAlertStatusSchema = z
  .object({
    status: z.enum([
      "acknowledged",
      "investigating",
      "resolved",
      "false_positive",
    ]),

    resolutionNote: z
      .string()
      .trim()
      .max(1000, "Resolution note cannot exceed 1000 characters")
      .optional(),
  })
  .refine(
    (data) =>
      !["resolved", "false_positive"].includes(data.status) ||
      Boolean(data.resolutionNote?.trim()),
    {
      message: "Resolution note is required for this status",
      path: ["resolutionNote"],
    }
  );

export const assignAlertSchema = z.object({
  assignedTo: objectIdSchema,
});

export const alertIdSchema = z.object({
  alertId: objectIdSchema,
});

export type CreateAlertInput = z.infer<typeof createAlertSchema>;
export type UpdateAlertStatusInput = z.infer<
  typeof updateAlertStatusSchema
>;
export type AssignAlertInput = z.infer<typeof assignAlertSchema>;
