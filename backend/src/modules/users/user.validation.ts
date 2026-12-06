import {z} from "zod";

const role = z.enum(["admin", "analyst", "investigator"]);

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string()
    .min(12)
    .max(72)
    .regex(/[a-z]/, "Password needs a lowercase letter")
    .regex(/[A-Z]/, "Password needs an uppercase letter")
    .regex(/[0-9]/, "Password needs a number"),
  role
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().optional(),
  role: role.optional()
}).refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" }
);

export const updateUserStatusSchema = z.object({
  isActive: z.boolean()
});