import {Worker} from "bullmq";
import {mkdir, writeFile} from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";

import {redis} from "../config/redis.js";
import {getReportExportRows} from "../modules/reports/report.service.js";
import type {ReportJobPayload,ReportJobType,} from "../queues/report.queue.js";
import {logger} from "../utils/logger.js";

const reportColumns: Record<ReportJobType, string[]> = {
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
  if (value === null || value === undefined) {
    return '""';
  }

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

const parseDate = (value?: string): Date | undefined => {
  if (!value) return undefined;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid report date: ${value}`);
  }

  return date;
};

const createCSV = (
  rows: Record<string, unknown>[],
  columns: string[]
) => {
  const header = columns.map(csvCell).join(",");

  const data = rows.map((row) =>
    columns.map((column) => csvCell(row[column])).join(",")
  );

  return "\uFEFF" + [header, ...data].join("\r\n");
};

export const reportWorker = new Worker<ReportJobPayload>(
  "reports",
  async (job) => {
    const { reportType, requestedBy, filters } = job.data;

    logger.info("Report generation started", {
      jobId: job.id,
      reportType,
      requestedBy,
    });

    const from = parseDate(filters.from);
    const to = parseDate(filters.to);

    if (from && to && from > to) {
      throw new Error("Report start date cannot be after end date");
    }

    const rows = await getReportExportRows(reportType, {
      from,
      to,
      page: filters.page,
      limit: filters.limit,
      type: filters.type,
      status: filters.status,
      riskLevel: filters.riskLevel,
      action: filters.action,
      entityType: filters.entityType,
    });

    const csv = createCSV(rows, reportColumns[reportType]);

    const outputDirectory = path.resolve(
      process.cwd(),
      "storage",
      "reports"
    );

    await mkdir(outputDirectory, { recursive: true });

    const fileName =
      `${reportType}-${Date.now()}-${randomUUID().slice(0, 8)}.csv`;

    const filePath = path.join(outputDirectory, fileName);

    await writeFile(filePath, csv, "utf8");

    logger.info("Report generation completed", {
      jobId: job.id,
      reportType,
      rowCount: rows.length,
      fileName,
    });

    return {
      success: true,
      reportType,
      requestedBy,
      fileName,
      filePath,
      rowCount: rows.length,
      generatedAt: new Date().toISOString(),
    };
  },
  {
    connection: redis,
    concurrency: 2,
  }
);

reportWorker.on("failed", (job, error) => {
  logger.error("Report worker job failed", {
    jobId: job?.id,
    error,
  });
});

reportWorker.on("error", (error) => {
  logger.error("Report worker error", { error });
});