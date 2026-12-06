import {Request, Response, NextFunction} from "express";

import {
  summaryReportSchema,
  transactionReportSchema,
  fraudReportSchema,
  amlReportSchema,
  auditReportSchema,
   reportExportTypeSchema,
  
} from "./report.validation.js";

import {
  getSummaryReport,
  getTransactionReport,
  getFraudReport,
  getAMLReport,
  getAuditReport,
  getReportExportRows,
  type ReportExportType,
} from "./report.service.js";

import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";
import {
  basename,
  isAbsolute,
  relative,
  resolve,
} from "node:path";

import { reportQueue } from "../../queues/report.queue.js";
import type { ReportJobType } from "../../queues/report.queue.js";



export const getSummary = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = summaryReportSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid report filters",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const report = await getSummaryReport(parsed.data);

    res.status(200).json({
      success: true,
      message: "Summary report generated successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

export const getTransactions = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = transactionReportSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid transaction report filters",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const report = await getTransactionReport(parsed.data);

    res.status(200).json({
      success: true,
      message: "Transaction report generated successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const getFraud = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = fraudReportSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid fraud report filters",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const report = await getFraudReport(parsed.data);

    res.status(200).json({
      success: true,
      message: "Fraud report generated successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const getAML = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = amlReportSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid AML report filters",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const report = await getAMLReport(parsed.data);

    res.status(200).json({
      success: true,
      message: "AML report generated successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const getAudit = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = auditReportSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid audit report filters",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const report = await getAuditReport(parsed.data);

    res.status(200).json({
      success: true,
      message: "Audit report generated successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

const csvColumns: Record<ReportExportType, string[]> = {
  transactions: [
    "transactionReference",
    "type",
    "sourceAccount",
    "destinationAccount",
    "amountMinor",
    "currency",
    "status",
    "description",
    "createdAt",
  ],
  fraud: [
    "transactionReference",
    "riskScore",
    "riskLevel",
    "recommendation",
    "detectionMethod",
    "modelVersion",
    "factors",
    "assessedAt",
    "createdAt",
  ],
  aml: [
    "reviewNumber",
    "customerName",
    "customerEmail",
    "accountNumber",
    "transactionReferences",
    "triggerType",
    "description",
    "riskScore",
    "riskLevel",
    "reasons",
    "status",
    "reviewNote",
    "createdAt",
  ],
  audit: [
    "actorName",
    "actorEmail",
    "action",
    "entityType",
    "entityId",
    "description",
    "changes",
    "ipAddress",
    "createdAt",
  ],
};

const csvCell = (value: unknown): string => {
  if (value === null || value === undefined) return '""';

  let text =
    value instanceof Date
      ? value.toISOString()
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);

  if (
    typeof value === "string" &&
    /^[\s\u0000-\u001F]*[=+\-@]/.test(text)
  ) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
};

const createCSV = (
  rows: Record<string, unknown>[],
  columns: string[]
): string => {
  const header = columns.map(csvCell).join(",");

  const data = rows.map((row) =>
    columns.map((column) => csvCell(row[column])).join(",")
  );

  return "\uFEFF" + [header, ...data].join("\r\n");
};

export const exportReportCSV = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const typeResult = reportExportTypeSchema.safeParse(
      req.params.reportType
    );

    if (!typeResult.success) {
      res.status(400).json({
        success: false,
        message: "Invalid report type",
      });
      return;
    }

    const reportType = typeResult.data;
    let filters: Record<string, any> = {};

    switch (reportType) {
      case "transactions": {
        const parsed = transactionReportSchema.safeParse(req.query);

        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid transaction filters",
            errors: parsed.error.flatten(),
          });
          return;
        }

        filters = parsed.data;
        break;
      }

      case "fraud": {
        const parsed = fraudReportSchema.safeParse(req.query);

        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid fraud filters",
            errors: parsed.error.flatten(),
          });
          return;
        }

        filters = parsed.data;
        break;
      }

      case "aml": {
        const parsed = amlReportSchema.safeParse(req.query);

        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid AML filters",
            errors: parsed.error.flatten(),
          });
          return;
        }

        filters = parsed.data;
        break;
      }

      case "audit": {
        const parsed = auditReportSchema.safeParse(req.query);

        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid audit filters",
            errors: parsed.error.flatten(),
          });
          return;
        }

        filters = parsed.data;
        break;
      }
    }

    const rows = await getReportExportRows(reportType, filters);
    const csv = createCSV(rows, csvColumns[reportType]);

    const date = new Date().toISOString().slice(0, 10);
    const filename = `${reportType}-report-${date}.csv`;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};
const makeReportJobFilters = (
  data: Record<string, unknown>
) => ({
  from:
    data.from instanceof Date
      ? data.from.toISOString()
      : undefined,
  to:
    data.to instanceof Date
      ? data.to.toISOString()
      : undefined,
  page: typeof data.page === "number" ? data.page : undefined,
  limit: typeof data.limit === "number" ? data.limit : undefined,
  type: typeof data.type === "string" ? data.type : undefined,
  status: typeof data.status === "string" ? data.status : undefined,
  riskLevel:
    typeof data.riskLevel === "string" ? data.riskLevel : undefined,
  action: typeof data.action === "string" ? data.action : undefined,
  entityType:
    typeof data.entityType === "string" ? data.entityType : undefined,
});

export const createReportJob = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const typeResult = reportExportTypeSchema.safeParse(
      req.body?.reportType
    );

    if (!typeResult.success) {
      res.status(400).json({
        success: false,
        message: "Invalid report type",
        errors: typeResult.error.flatten(),
      });
      return;
    }

    const reportType: ReportJobType = typeResult.data;
    const rawFilters = req.body?.filters ?? {};
    let parsedFilters: Record<string, unknown>;

    switch (reportType) {
      case "transactions": {
        const parsed = transactionReportSchema.safeParse(rawFilters);
        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid transaction report filters",
            errors: parsed.error.flatten(),
          });
          return;
        }
        parsedFilters = parsed.data as unknown as Record<string, unknown>;
        break;
      }

      case "fraud": {
        const parsed = fraudReportSchema.safeParse(rawFilters);
        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid fraud report filters",
            errors: parsed.error.flatten(),
          });
          return;
        }
        parsedFilters = parsed.data as unknown as Record<string, unknown>;
        break;
      }

      case "aml": {
        const parsed = amlReportSchema.safeParse(rawFilters);
        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid AML report filters",
            errors: parsed.error.flatten(),
          });
          return;
        }
        parsedFilters = parsed.data as unknown as Record<string, unknown>;
        break;
      }

      case "audit": {
        const parsed = auditReportSchema.safeParse(rawFilters);
        if (!parsed.success) {
          res.status(400).json({
            success: false,
            message: "Invalid audit report filters",
            errors: parsed.error.flatten(),
          });
          return;
        }
        parsedFilters = parsed.data as unknown as Record<string, unknown>;
        break;
      }
    }

    const job = await reportQueue.add(
      "generate-report",
      {
        reportType,
        requestedBy: userId,
        filters: makeReportJobFilters(parsedFilters),
      },
      {
        jobId: `report-${randomUUID()}`,
      }
    );

    res.status(202).json({
      success: true,
      message: "Report generation queued successfully",
      data: {
        jobId: job.id,
        state: "waiting",
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getReportJobStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const jobId = req.params.jobId;

    if (typeof jobId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid report job ID",
      });
      return;
    }

    const job = await reportQueue.getJob(jobId);

    if (!job) {
      res.status(404).json({
        success: false,
        message: "Report job not found",
      });
      return;
    }

    if (
      req.user?.role !== "admin" &&
      job.data.requestedBy !== req.user?.id
    ) {
      res.status(403).json({
        success: false,
        message: "You cannot access this report job",
      });
      return;
    }

    const state = await job.getState();
    const result = job.returnvalue as {
      reportType?: string;
      fileName?: string;
      rowCount?: number;
      generatedAt?: string;
    } | null;

    res.status(200).json({
      success: true,
      message: "Report job status fetched successfully",
      data: {
        jobId,
        state,
        result:
          state === "completed" && result
            ? {
                reportType: result.reportType,
                fileName: result.fileName,
                rowCount: result.rowCount,
                generatedAt: result.generatedAt,
              }
            : undefined,
        error: state === "failed" ? job.failedReason : undefined,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const downloadReportJob = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const jobId = req.params.jobId;

    if (typeof jobId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid report job ID",
      });
      return;
    }

    const job = await reportQueue.getJob(jobId);

    if (!job) {
      res.status(404).json({
        success: false,
        message: "Report job not found",
      });
      return;
    }

    if (
      req.user?.role !== "admin" &&
      job.data.requestedBy !== req.user?.id
    ) {
      res.status(403).json({
        success: false,
        message: "You cannot download this report",
      });
      return;
    }

    if ((await job.getState()) !== "completed") {
      res.status(409).json({
        success: false,
        message: "Report is not ready for download",
      });
      return;
    }

    const result = job.returnvalue as {
      filePath?: string;
      fileName?: string;
    } | null;

    if (
      !result ||
      typeof result.filePath !== "string" ||
      typeof result.fileName !== "string"
    ) {
      res.status(500).json({
        success: false,
        message: "Generated report metadata is invalid",
      });
      return;
    }

    const reportsDirectory = resolve(
      process.cwd(),
      "storage",
      "reports"
    );

    const filePath = resolve(result.filePath);
    const relativePath = relative(reportsDirectory, filePath);

    if (
      !relativePath ||
      relativePath.startsWith("..") ||
      isAbsolute(relativePath)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid report file location",
      });
      return;
    }

    await access(filePath);

    res.download(filePath, basename(result.fileName), (error) => {
      if (error && !res.headersSent) {
        next(error);
      }
    });
  } catch (error) {
    next(error);
  }
};