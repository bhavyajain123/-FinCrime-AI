import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, FileDown, RefreshCw } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Button from "../components/ui/Button";
import Table from "../components/ui/Table";
import { useToastStore } from "../store/useToastStore";
import {
  reportService,
  type ReportFilters,
  type ReportRow,
  type ReportType,
} from "../services/reportService";
import "./reports.css";

const reportNames: Record<ReportType, string> = {
  transactions: "Transactions",
  fraud: "Fraud assessments",
  aml: "AML reviews",
  audit: "Audit logs",
};

const riskLevels = ["low", "medium", "high", "critical"] as const;

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};

const text = (value: unknown) => {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const dateText = (value: unknown) => {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const moneyText = (minor: unknown, currency: unknown) => {
  const amount = Number(minor);
  if (!Number.isFinite(amount)) return "—";

  const code = typeof currency === "string" && currency ? currency : "INR";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toLocaleString("en-IN")} ${code}`;
  }
};

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
};

const getColumns = (type: ReportType): string[] => {
  switch (type) {
    case "transactions":
      return ["Transaction", "Type", "Amount", "Status", "Created"];
    case "fraud":
      return ["Transaction", "Risk score", "Risk level", "Recommendation", "Assessed"];
    case "aml":
      return ["Review", "Customer", "Risk score", "Risk level", "Status", "Created"];
    case "audit":
      return ["Actor", "Action", "Entity", "Description", "Created"];
  }
};

const getCells = (type: ReportType, row: ReportRow): string[] => {
  if (type === "transactions") {
    return [
      text(row.transactionReference),
      text(row.type),
      moneyText(row.amountMinor, row.currency),
      text(row.status),
      dateText(row.createdAt),
    ];
  }

  if (type === "fraud") {
    const transaction = record(row.transaction);
    return [
      text(transaction.transactionReference ?? row.transactionReference),
      text(row.riskScore),
      text(row.riskLevel),
      text(row.recommendation),
      dateText(row.assessedAt ?? row.createdAt),
    ];
  }

  if (type === "aml") {
    const customer = record(row.customer);
    return [
      text(row.reviewNumber),
      text(customer.fullName),
      text(row.riskScore),
      text(row.riskLevel),
      text(row.status),
      dateText(row.createdAt),
    ];
  }

  const actor = record(row.actor);
  return [
    text(actor.name),
    text(row.action),
    text(row.entityType),
    text(row.description),
    dateText(row.createdAt),
  ];
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

export default function Reports() {
  const toast = useToastStore((state) => state.show);
  const [reportType, setReportType] = useState<ReportType>("transactions");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [transactionType, setTransactionType] = useState("");
  const [status, setStatus] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(1);
  const [jobId, setJobId] = useState("");
  const [exporting, setExporting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const filters = useMemo<ReportFilters>(() => {
    const result: ReportFilters = { page, limit: 10 };

    if (fromDate) result.from = new Date(`${fromDate}T00:00:00.000Z`).toISOString();
    if (toDate) result.to = new Date(`${toDate}T23:59:59.999Z`).toISOString();

    if (reportType === "transactions") {
      if (transactionType) result.type = transactionType as ReportFilters["type"];
      if (status) result.status = status;
    }

    if (reportType === "fraud" || reportType === "aml") {
      if (riskLevel) result.riskLevel = riskLevel as ReportFilters["riskLevel"];
    }

    if (reportType === "aml" && status) result.status = status;

    if (reportType === "audit") {
      if (action.trim()) result.action = action.trim();
      if (entityType.trim()) result.entityType = entityType.trim();
    }

    return result;
  }, [fromDate, toDate, page, reportType, transactionType, status, riskLevel, action, entityType]);

  const summaryQuery = useQuery({
    queryKey: ["reports-summary", fromDate, toDate],
    queryFn: () =>
      reportService.summary({
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {}),
      }),
    refetchInterval: 60000,
  });

  const datasetQuery = useQuery({
    queryKey: ["reports-dataset", reportType, filters],
    queryFn: () => reportService.dataset(reportType, filters),
    refetchInterval: 60000,
  });

  const jobMutation = useMutation({
    mutationFn: () => reportService.createJob({ reportType, filters }),
    onSuccess: (result) => {
      setJobId(result.jobId);
      toast("Report generation queued");
    },
    onError: (error) => toast(errorText(error)),
  });

  const jobQuery = useQuery({
    queryKey: ["report-job", jobId],
    queryFn: () => reportService.jobStatus(jobId),
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      return state === "completed" || state === "failed" ? false : 2000;
    },
  });

  const summary = summaryQuery.data;
  const dataset = datasetQuery.data;
  const pagination = dataset?.pagination;
  const job = jobQuery.data;

  const changeReportType = (value: ReportType) => {
    setReportType(value);
    setPage(1);
    setStatus("");
    setRiskLevel("");
    setTransactionType("");
    setAction("");
    setEntityType("");
    setJobId("");
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await reportService.exportCSV(reportType, filters);
      const date = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `${reportType}-report-${date}.csv`);
      toast(`${reportNames[reportType]} CSV exported`);
    } catch (error) {
      toast(errorText(error));
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadJob = async () => {
    if (!jobId || job?.state !== "completed") return;

    setDownloading(true);
    try {
      const blob = await reportService.downloadJob(jobId);
      const fileName = job.result?.fileName || `${reportType}-report.csv`;
      downloadBlob(blob, fileName);
      toast("Generated report downloaded");
    } catch (error) {
      toast(errorText(error));
    } finally {
      setDownloading(false);
    }
  };

  const summaryCards = [
    { label: "Customers", value: summary?.customers },
    { label: "Accounts", value: summary?.accounts },
    { label: "Transactions", value: summary?.transactions.total },
    { label: "Fraud assessments", value: summary?.fraud.total },
    { label: "AML reviews", value: summary?.aml.total },
    { label: "Alerts", value: summary?.alerts },
  ];

  return (
    <div className="reports-page">
      <PageHeader
        title="Reports & analytics"
        subtitle="Generate operational reports from live financial crime data."
      />

      <div className="reports-summary-grid">
        {summaryCards.map((item) => (
          <div className="reports-summary-card" key={item.label}>
            <span>{item.label}</span>
            <strong>
              {summaryQuery.isLoading ? "—" : (item.value ?? 0).toLocaleString("en-IN")}
            </strong>
          </div>
        ))}
      </div>

      {summaryQuery.isError && (
        <div className="reports-error">Summary unavailable: {errorText(summaryQuery.error)}</div>
      )}

      <Panel
        title="Report builder"
        subtitle="Choose a report, apply filters and export the matching records."
      >
        <div className="reports-filters">
          <label>
            Report type
            <select
              value={reportType}
              onChange={(event) => changeReportType(event.target.value as ReportType)}
            >
              {Object.entries(reportNames).map(([value, name]) => (
                <option value={value} key={value}>{name}</option>
              ))}
            </select>
          </label>

          <label>
            From date
            <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} />
          </label>

          <label>
            To date
            <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => { setToDate(event.target.value); setPage(1); }} />
          </label>

          {reportType === "transactions" && (
            <>
              <label>
                Transaction type
                <select value={transactionType} onChange={(event) => { setTransactionType(event.target.value); setPage(1); }}>
                  <option value="">All types</option>
                  <option value="deposit">Deposit</option>
                  <option value="withdrawal">Withdrawal</option>
                  <option value="transfer">Transfer</option>
                </select>
              </label>
              <label>
                Status
                <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </label>
            </>
          )}

          {(reportType === "fraud" || reportType === "aml") && (
            <label>
              Risk level
              <select value={riskLevel} onChange={(event) => { setRiskLevel(event.target.value); setPage(1); }}>
                <option value="">All risk levels</option>
                {riskLevels.map((level) => <option value={level} key={level}>{level.toUpperCase()}</option>)}
              </select>
            </label>
          )}

          {reportType === "aml" && (
            <label>
              Review status
              <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {[
                  ["open", "Open"],
                  ["under_review", "Under review"],
                  ["escalated", "Escalated"],
                  ["cleared", "Cleared"],
                  ["closed", "Closed"],
                ].map(([value, name]) => <option value={value} key={value}>{name}</option>)}
              </select>
            </label>
          )}

          {reportType === "audit" && (
            <>
              <label>
                Action
                <input value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }} placeholder="Filter by action" />
              </label>
              <label>
                Entity type
                <input value={entityType} onChange={(event) => { setEntityType(event.target.value); setPage(1); }} placeholder="Filter by entity" />
              </label>
            </>
          )}
        </div>

        <div className="reports-actions">
          <Button onClick={handleExport} disabled={exporting || datasetQuery.isLoading}>
            <Download size={14} /> {exporting ? "Exporting..." : "Export CSV"}
          </Button>
          <Button variant="primary" onClick={() => { setJobId(""); jobMutation.mutate(); }} disabled={jobMutation.isPending}>
            <FileDown size={14} /> {jobMutation.isPending ? "Queuing..." : "Generate downloadable file"}
          </Button>
          <Button onClick={() => { void summaryQuery.refetch(); void datasetQuery.refetch(); }} disabled={summaryQuery.isFetching || datasetQuery.isFetching}>
            <RefreshCw size={14} /> Refresh
          </Button>
        </div>

        {jobId && (
          <div className="reports-job-status">
            <div>
              <strong>Background report</strong>
              <span>Job: {jobId}</span>
              <span>Status: {jobQuery.isLoading ? "Checking..." : (job?.state ?? "Waiting")}</span>
              {job?.result && (
                <span>{job.result.rowCount ?? 0} rows · {job.result.fileName}</span>
              )}
              {job?.error && <span className="reports-error">{job.error}</span>}
              {jobQuery.isError && <span className="reports-error">{errorText(jobQuery.error)}</span>}
            </div>
            <Button
              variant="primary"
              onClick={handleDownloadJob}
              disabled={job?.state !== "completed" || downloading}
            >
              <Download size={14} /> {downloading ? "Downloading..." : "Download file"}
            </Button>
          </div>
        )}
      </Panel>

      <Panel
        title={`${reportNames[reportType]} report`}
        subtitle={datasetQuery.isLoading ? "Loading report data..." : `${pagination?.total ?? 0} matching records`}
      >
        {datasetQuery.isLoading ? (
          <div className="reports-state">Loading report data...</div>
        ) : datasetQuery.isError ? (
          <div className="reports-error">{errorText(datasetQuery.error)}</div>
        ) : !dataset?.rows.length ? (
          <div className="reports-state">No records found for the selected filters.</div>
        ) : (
          <div className="reports-table-wrap">
            <Table heads={getColumns(reportType)}>
              {dataset.rows.map((row, index) => (
                <tr key={String(row._id ?? row.id ?? index)}>
                  {getCells(reportType, row).map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </Table>
          </div>
        )}

        <div className="reports-pagination">
          <span>
            Page {pagination?.page ?? page} of {Math.max(1, pagination?.totalPages ?? 1)}
            {pagination ? ` · ${pagination.total} records` : ""}
          </span>
          <div>
            <Button
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || datasetQuery.isFetching}
            >
              Previous
            </Button>
            <Button
              onClick={() => setPage((current) => current + 1)}
              disabled={!pagination || page >= pagination.totalPages || datasetQuery.isFetching}
            >
              Next
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
