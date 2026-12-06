import {z} from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const screeningRequestSchema = z
  .object({
    alertId: objectIdSchema.optional(),

    transactionIds: z
      .array(objectIdSchema)
      .max(100)
      .optional(),
  })
  .strict();