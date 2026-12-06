
import {z} from "zod";
const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");


export const createAMLReviewSchema = z.object({
  customer: objectIdSchema,
  account: objectIdSchema.optional(),
  transactions: z
    .array(objectIdSchema)
    .optional(),

  alert: objectIdSchema.optional(),

  triggerType: z.enum(["transaction_monitoring","customer_risk","unusual_pattern","manual",]),

  description: z
    .string()
    .trim()
    .min(5, "Description must contain at least 5 characters")
    .max(1000, "Description cannot exceed 1000 characters"),

  riskScore: z
    .number()
    .min(0, "Risk score cannot be below 0")
    .max(100, "Risk score cannot exceed 100"),

  riskLevel: z.enum(["low","medium","high","critical",]),

  reasons: z
    .array(z.string().trim().min(2).max(300))
    .max(20)
    .optional(),
});


export const assignAMLReviewSchema = z.object({assignedTo: objectIdSchema,});
export const updateAMLReviewStatusSchema = z
  .object({
    status: z.enum([
      "under_review",
      "escalated",
      "cleared",
      "closed",
    ]),

    reviewNote: z
      .string()
      .trim()
      .max(1000, "Review note cannot exceed 1000 characters")
      .optional(),
  })
  .refine(
    (data) =>
      !["cleared", "closed"].includes(data.status) ||
      Boolean(data.reviewNote?.trim()),
    {
      message: "Review note is required to clear or close an AML review",
      path: ["reviewNote"],
    }
  );

export const amlReviewIdSchema = z.object({
  reviewId: objectIdSchema,
});

export type CreateAMLReviewInput = z.infer<
  typeof createAMLReviewSchema
>;

export type AssignAMLReviewInput = z.infer<
  typeof assignAMLReviewSchema
>;

export type UpdateAMLReviewStatusInput = z.infer<
  typeof updateAMLReviewStatusSchema
>;
