import {z} from "zod";

const customerFields={
     fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().max(20).optional(),
  country: z.string().trim().min(2).max(80),
  occupation: z.string().trim().max(100).optional(),
  address: z.string().trim().max(300).optional()
};
export const createCustomerSchema= z.object({...customerFields});

export const updateCustomerSchema= z.object({
     fullName: customerFields.fullName.optional(),
  email: customerFields.email,
  phone: customerFields.phone,
  country: customerFields.country.optional(),
  occupation: customerFields.occupation,
  address: customerFields.address,
  kycStatus: z.enum(["pending", "verified", "rejected"]).optional(),
  riskLevel: z.enum(["low", "medium", "high", "critical"]).optional()
}).refine(
    (data)=> Object.keys(data).length>0,
    {message:"atleast one field is required"}

);