
import {z} from "zod";
export const createAccountSchema = z.object({
  customerId: z.string().regex(/^[0-9a-fA-F]{24}$/,"Invalid customer ID"),
  accountType: z.enum(["savings","current","business"]),
  currency: z.string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Invalid currency code")
    .default("INR"),
  branch: z.string().trim().max(100).optional()
});

export const updateAccountSchema = z.object({
  status: z.enum([
    "active",
    "frozen",
    "closed"
  ])
});
