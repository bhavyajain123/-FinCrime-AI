
import {z} from "zod";

export const generateSARSchema = z.object({
  reportType: z.enum(["SAR", "STR"]),
  additionalContext: z.string().trim().max(3000).optional(),
});

const narrativeSchema = z.object({
  executive_summary: z.string().trim().min(1).max(10000),
  customer_profile: z.string().trim().min(1).max(10000),
  account_activity: z.string().trim().min(1).max(10000),
  suspicious_activity: z.string().trim().min(1).max(10000),
  transaction_analysis: z.string().trim().min(1).max(10000),
  risk_indicators: z.array(z.string().trim().min(1)).max(50),
  supporting_facts: z.array(z.string().trim().min(1)).max(100),
  missing_information: z.array(z.string().trim().min(1)).max(50),
  analyst_review_notes: z.array(z.string().trim().min(1)).max(50),
});

export const updateSARNarrativeSchema = z.object({
  narrative: narrativeSchema,
});

export const reviewSARSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reviewNote: z.string().trim().min(1).max(2000),
});

export type GenerateSARInput = z.infer<typeof generateSARSchema>;
export type UpdateSARNarrativeInput = z.infer<typeof updateSARNarrativeSchema>;
export type ReviewSARInput = z.infer<typeof reviewSARSchema>;
