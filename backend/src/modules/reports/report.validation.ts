import {z} from "zod";
const dateFields = {
    from:z.coerce.date().optional(),
    to:z.coerce.date().optional(),
};
const validateDateRange=(
    data:{from?:Date; to?:Date},
    ctx:z.RefinementCtx
)=>{
     if (data.from && data.to && data.from > data.to) {
    ctx.addIssue({
      code: "custom",
      message: "From date cannot be after To date",
      path: ["from"],
    });
  }
};

const paginationFields={
    page:z.coerce.number().int().min(1).default(1),
    limit:z.coerce.number().int().min(1).max(100).default(20),
};

export const summaryReportSchema=z
.object({
     ...dateFields,
})
.superRefine(validateDateRange);
export const transactionReportSchema = z
  .object({
    ...dateFields,
    ...paginationFields,
    type: z.enum(["deposit", "withdrawal", "transfer"]).optional(),
    status: z.string().trim().optional(),
  })
  .superRefine(validateDateRange);

export const fraudReportSchema = z
  .object({
    ...dateFields,
    ...paginationFields,
    riskLevel: z.enum(["low", "medium", "high", "critical"]).optional(),
  })
  .superRefine(validateDateRange);

export const amlReportSchema = z
  .object({
    ...dateFields,
    ...paginationFields,
    riskLevel: z.enum(["low", "medium", "high", "critical"]).optional(),
    status: z
      .enum(["open", "under_review", "escalated", "cleared", "closed"])
      .optional(),
  })
  .superRefine(validateDateRange);

export const auditReportSchema = z
  .object({
    ...dateFields,
    ...paginationFields,
    action: z.string().trim().optional(),
    entityType: z.string().trim().optional(),
  })
  .superRefine(validateDateRange);

  export const reportExportTypeSchema = z.enum([
  "transactions",
  "fraud",
  "aml",
  "audit",
]);