import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  RefreshCw,
  ShieldAlert,
  ClipboardList,
  Eye,
  X,
  AlertCircle,
} from "lucide-react";

import {
  amlService,
  type AMLReviewRecord,
  type AMLReviewStatus,
  type AMLUser,
} from "../services/amlService";
import {
  sarService,
  type SARReport,
  type SARReportType,
  type SARNarrative,
} from "../services/sarService";

import "./aml.css";

const transitions: Record<AMLReviewStatus, AMLReviewStatus[]> = {
  open: ["under_review", "escalated"],
  under_review: ["escalated", "cleared", "closed"],
  escalated: ["under_review", "cleared", "closed"],
  cleared: ["closed"],
  closed: [],
};

const label = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());

const shortId = (
  value?: string | { _id: string } | null
) => {
  if (!value) return "—";

  const id = typeof value === "string" ? value : value._id;

  return id.length > 14 ? `${id.slice(0, 10)}...` : id;
};

const customerName = (value: AMLReviewRecord["customer"]) =>
  typeof value === "object" && value
    ? value.fullName
    : shortId(value);

const accountName = (value: AMLReviewRecord["account"]) =>
  typeof value === "object" && value
    ? value.accountNumber
    : shortId(value);

const formatAmount = (amountMinor: number, currency: string) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);

const assignedId = (value?: AMLUser | string) =>
  typeof value === "string" ? value : value?._id ?? "";

const assignedName = (value?: AMLUser | string) =>
  typeof value === "object" && value ? value.name : value ? shortId(value) : "Unassigned";

const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const errorMessage = (error: unknown) => {
  if (error && typeof error === "object" && "response" in error) {
    const response = (
      error as { response?: { data?: { message?: string } } }
    ).response;

    if (response?.data?.message) return response.data.message;
  }

  return error instanceof Error ? error.message : "Something went wrong";
};

export default function AMLReviews() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [page, setPage] = useState(1);
const [sarReport, setSarReport] = useState<SARReport | null>(null);
const [sarReportType, setSarReportType] = useState<SARReportType>("SAR");
const [sarError, setSarError] = useState("");
const [sarContext, setSarContext] = useState("");

  const [selectedReview, setSelectedReview] =
    useState<AMLReviewRecord | null>(null);

  const [pendingChange, setPendingChange] = useState<{
    review: AMLReviewRecord;
    status: AMLReviewStatus;
  } | null>(null);

  const [reviewNote, setReviewNote] = useState("");
  const [actionError, setActionError] = useState("");

  const reviewsQuery = useQuery({
    queryKey: ["aml-reviews", page, search, status, riskLevel],
    queryFn: () =>
      amlService.list({
        page,
        limit: 10,
        search: search.trim() || undefined,
        status: status
          ? (status as AMLReviewStatus)
          : undefined,
        riskLevel: riskLevel
          ? (riskLevel as "low" | "medium" | "high" | "critical")
          : undefined,
      }),
    refetchInterval: 30000,
  });

  const assigneesQuery = useQuery({
    queryKey: ["aml-assignees"],
    queryFn: amlService.assignees,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["aml-reviews"] });

  const assignMutation = useMutation({
    mutationFn: ({
      reviewId,
      assignedTo,
    }: {
      reviewId: string;
      assignedTo: string;
    }) => amlService.assign(reviewId, assignedTo),

    onSuccess: async () => {
      setActionError("");
      await refresh();
    },

    onError: (error) => setActionError(errorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      reviewId,
      status,
      reviewNote,
    }: {
      reviewId: string;
      status: AMLReviewStatus;
      reviewNote?: string;
    }) =>
      amlService.updateStatus(reviewId, {
        status,
        reviewNote,
      }),

    onSuccess: async () => {
      setActionError("");
      setPendingChange(null);
      setReviewNote("");
      await refresh();
    },

    onError: (error) => setActionError(errorMessage(error)),
  });
  const generateSARMutation = useMutation({
  mutationFn: () =>
    sarService.generate(
      selectedReview!._id,
      sarReportType,
      sarContext.trim() || undefined
    ),

  onSuccess: (report) => {
    setSarReport(report);
    setSarError("");
  },

  onError: (error) => {
    setSarError(errorMessage(error));
  },
});

  const sarReportsQuery = useQuery({
    queryKey: ["sar-reports", selectedReview?._id],
    queryFn: () => sarService.list(selectedReview!._id),
    enabled: !!selectedReview,
  });

  const sarReports = sarReportsQuery.data ?? [];

  const submitSARMutation = useMutation({
    mutationFn: sarService.submit,
    onSuccess: async (report) => {
      setSarReport(report);
      await queryClient.invalidateQueries({
        queryKey: ["sar-reports", selectedReview?._id],
      });
    },
    onError: (error) => setSarError(errorMessage(error)),
  });

  const reviewSARMutation = useMutation({
    mutationFn: ({
      reportId,
      decision,
      note,
    }: {
      reportId: string;
      decision: "approved" | "rejected";
      note: string;
    }) => sarService.review(reportId, decision, note),
    onSuccess: async (report) => {
      setSarReport(report);
      await queryClient.invalidateQueries({
        queryKey: ["sar-reports", selectedReview?._id],
      });
    },
    onError: (error) => setSarError(errorMessage(error)),
  });


  const reviews = reviewsQuery.data?.reviews ?? [];
  const pagination = reviewsQuery.data?.pagination;
  const assignees = assigneesQuery.data ?? [];

  const requestStatusChange = (
    review: AMLReviewRecord,
    nextStatus: AMLReviewStatus
  ) => {
    setActionError("");

    if (nextStatus === "cleared" || nextStatus === "closed") {
      setPendingChange({ review, status: nextStatus });
      setReviewNote("");
      return;
    }

    statusMutation.mutate({
      reviewId: review._id,
      status: nextStatus,
    });
  };

  const submitReviewNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!pendingChange || !reviewNote.trim()) return;

    statusMutation.mutate({
      reviewId: pendingChange.review._id,
      status: pendingChange.status,
      reviewNote: reviewNote.trim(),
    });
  };

  return (
    <div className="aml-page">
      <div className="aml-heading">
        <div>
          <div className="aml-eyebrow">COMPLIANCE WORKSPACE</div>
          <h1>AML Review Management</h1>
          <p>Monitor suspicious activity and manage anti-money laundering reviews.</p>
        </div>

        <button
          className="aml-refresh"
          onClick={() => refresh()}
          disabled={reviewsQuery.isFetching}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="aml-summary">
        <div className="aml-summary-card">
          <div className="aml-summary-icon">
            <ClipboardList size={19} />
          </div>
          <div>
            <span>Total reviews</span>
            <strong>{pagination?.total ?? 0}</strong>
          </div>
        </div>

        <div className="aml-summary-card">
          <div className="aml-summary-icon">
            <ShieldAlert size={19} />
          </div>
          <div>
            <span>High-risk on this page</span>
            <strong>
              {reviews.filter(
                (review) =>
                  review.riskLevel === "high" ||
                  review.riskLevel === "critical"
              ).length}
            </strong>
          </div>
        </div>

        <div className="aml-summary-card">
          <div className="aml-summary-icon">
            <AlertCircle size={19} />
          </div>
          <div>
            <span>Open on this page</span>
            <strong>
              {reviews.filter((review) => review.status === "open").length}
            </strong>
          </div>
        </div>
      </div>

      <section className="aml-panel">
        <div className="aml-panel-header">
          <div>
            <h2>AML review queue</h2>
            <p>
              {reviewsQuery.isLoading
                ? "Loading reviews..."
                : `${reviews.length} reviews shown · ${pagination?.total ?? 0} total records`}
            </p>
          </div>
        </div>

        <div className="aml-filters">
          <div className="aml-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search review number or description..."
            />
          </div>

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="under_review">Under review</option>
            <option value="escalated">Escalated</option>
            <option value="cleared">Cleared</option>
            <option value="closed">Closed</option>
          </select>

          <select
            value={riskLevel}
            onChange={(event) => {
              setRiskLevel(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All risk levels</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        {actionError && (
          <div className="aml-error" role="alert">
            <AlertCircle size={16} />
            {actionError}
          </div>
        )}

        {reviewsQuery.isLoading ? (
          <div className="aml-state">Loading AML reviews...</div>
        ) : reviewsQuery.isError ? (
          <div className="aml-state aml-error-text">
            {errorMessage(reviewsQuery.error)}
          </div>
        ) : reviews.length === 0 ? (
          <div className="aml-state">No AML reviews found.</div>
        ) : (
          <div className="aml-table-wrap">
            <table className="aml-table">
              <thead>
                <tr>
                  <th>REVIEW</th>
                  <th>TRIGGER</th>
                  <th>RISK</th>
                  <th>SCORE</th>
                  <th>ASSIGNED TO</th>
                  <th>STATUS</th>
                  <th>CREATED</th>
                  <th>DETAILS</th>
                </tr>
              </thead>

              <tbody>
                {reviews.map((review) => {
                  const isCompleted =
                    review.status === "cleared" ||
                    review.status === "closed";

                  const nextStatuses = transitions[review.status];

                  return (
                    <tr key={review._id}>
                      <td>
                     <strong>{review.reviewNumber}</strong>
<small>
  {customerName(review.customer)}
  {typeof review.customer === "object" && review.customer
    ? ` · ${review.customer.customerCode}`
    : ""}
</small>
                      </td>

                      <td>{label(review.triggerType)}</td>

                      <td>
                        <span className={`aml-risk ${review.riskLevel}`}>
                          {label(review.riskLevel)}
                        </span>
                      </td>

                      <td>
                        <div className="aml-score">
                          <strong>{review.riskScore}/100</strong>
                          <div className="aml-score-track">
                            <span
                              className={`aml-score-fill ${review.riskLevel}`}
                              style={{ width: `${review.riskScore}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td>
                        <select
                          className="aml-inline-select"
                          value={assignedId(review.assignedTo)}
                          disabled={isCompleted || assignMutation.isPending}
                          onChange={(event) => {
                            if (event.target.value) {
                              assignMutation.mutate({
                                reviewId: review._id,
                                assignedTo: event.target.value,
                              });
                            }
                          }}
                        >
                          <option value="" disabled>
                            Unassigned
                          </option>

                          {assignees.map((user) => (
                            <option key={user._id} value={user._id}>
                              {user.name} ({user.role})
                            </option>
                          ))}
                        </select>
                        <small>{assignedName(review.assignedTo)}</small>
                      </td>

                      <td>
                        <select
                          className="aml-inline-select"
                          value={review.status}
                          disabled={
                            nextStatuses.length === 0 ||
                            statusMutation.isPending
                          }
                          onChange={(event) =>
                            requestStatusChange(
                              review,
                              event.target.value as AMLReviewStatus
                            )
                          }
                        >
                          <option value={review.status}>
                            {label(review.status)}
                          </option>

                          {nextStatuses.map((nextStatus) => (
                            <option key={nextStatus} value={nextStatus}>
                              {label(nextStatus)}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>{dateTime(review.createdAt)}</td>

                      <td>
                        <button
                          className="aml-view-button"
                          onClick={() => setSelectedReview(review)}
                          title="View review details"
                        >
                          <Eye size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="aml-pagination">
          <span>
            Page {pagination?.page ?? 1} of {pagination?.totalPages ?? 1}
          </span>

          <div>
            <button
              disabled={page <= 1 || reviewsQuery.isFetching}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>

            <button
              disabled={
                page >= (pagination?.totalPages ?? 1) ||
                reviewsQuery.isFetching
              }
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selectedReview && (
        <div
          className="aml-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedReview(null);
            }
          }}
        >
          <section className="aml-modal">
            <div className="aml-modal-header">
              <div>
                <span>AML REVIEW DETAILS</span>
                <h2>{selectedReview.reviewNumber}</h2>
              </div>

              <button onClick={() => setSelectedReview(null)}>
                <X size={19} />
              </button>
            </div>

            <div className="aml-detail-grid">
              <div>
                <span>Risk level</span>
                <strong>{label(selectedReview.riskLevel)}</strong>
              </div>
              <div>
                <span>Risk score</span>
                <strong>{selectedReview.riskScore}/100</strong>
              </div>
              <div>
                <span>Status</span>
                <strong>{label(selectedReview.status)}</strong>
              </div>
              <div>
                <span>Trigger</span>
                <strong>{label(selectedReview.triggerType)}</strong>
              </div>
             <div>
  <span>Customer</span>
  <strong>{customerName(selectedReview.customer)}</strong>

  {typeof selectedReview.customer === "object" &&
    selectedReview.customer && (
      <small>
        {selectedReview.customer.customerCode} ·{" "}
        {selectedReview.customer.country}
      </small>
    )}
</div>

<div>
  <span>Account</span>
  <strong>{accountName(selectedReview.account)}</strong>

  {typeof selectedReview.account === "object" &&
    selectedReview.account && (
      <small>
        {label(selectedReview.account.accountType)} ·{" "}
        {selectedReview.account.currency} ·{" "}
        {label(selectedReview.account.status)}
      </small>
    )}
</div>
              <div>
                <span>Account reference</span>
                <strong>{shortId(selectedReview.account)}</strong>
              </div>
              <div>
                <span>Related transactions</span>
                <strong>{selectedReview.transactions?.length ?? 0}</strong>
              </div>
            <div>
  <span>Linked alert</span>

  <strong>
    {typeof selectedReview.alert === "object" &&
    selectedReview.alert
      ? selectedReview.alert.alertNumber
      : shortId(selectedReview.alert)}
  </strong>

  {typeof selectedReview.alert === "object" &&
    selectedReview.alert && (
      <small>{selectedReview.alert.title}</small>
    )}
</div>
            </div>

            <div className="aml-detail-section">
              <h3>Description</h3>
              <p>{selectedReview.description}</p>
            </div>

            <div className="aml-detail-section">
              <h3>Reasons</h3>
              {selectedReview.reasons?.length ? (
                <ul>
                  {selectedReview.reasons.map((reason, index) => (
                    <li key={`${index}-${reason}`}>{reason}</li>
                  ))}
                </ul>
              ) : (
                <p>No additional reasons recorded.</p>
              )}
            </div>
            <div className="aml-detail-section">
  <h3>
    Related transactions ({selectedReview.transactions?.length ?? 0})
  </h3>

  {selectedReview.transactions?.length ? (
    <div className="aml-transaction-list">
      {selectedReview.transactions.map((transaction, index) => {
        if (typeof transaction === "string") {
          return (
            <article className="aml-transaction-card" key={transaction}>
              <strong>{shortId(transaction)}</strong>
            </article>
          );
        }

        return (
          <article
            className="aml-transaction-card"
            key={transaction._id}
          >
            <div className="aml-transaction-top">
              <strong>{transaction.transactionReference}</strong>
              <span>{label(transaction.type)}</span>
            </div>

            <div className="aml-transaction-amount">
              {formatAmount(
                transaction.amountMinor,
                transaction.currency
              )}
            </div>

            <p>
              Status: {label(transaction.status)}
            </p>

            {transaction.description && (
              <p>{transaction.description}</p>
            )}

            <div className="aml-transaction-accounts">
              <span>
                From:{" "}
                {typeof transaction.sourceAccount === "object" &&
                transaction.sourceAccount
                  ? transaction.sourceAccount.accountNumber
                  : shortId(transaction.sourceAccount)}
              </span>

              <span>
                To:{" "}
                {typeof transaction.destinationAccount === "object" &&
                transaction.destinationAccount
                  ? transaction.destinationAccount.accountNumber
                  : shortId(transaction.destinationAccount)}
              </span>
            </div>

            <small>{dateTime(transaction.createdAt)}</small>
          </article>
        );
      })}
    </div>
  ) : (
    <p>No related transactions recorded.</p>
  )}
</div>

            <div className="aml-detail-section">
              <h3>Assignment and review</h3>

<div className="aml-detail-section sar-section">
  <h3>SAR / STR Reporting</h3>
  <p>Generate an AI-assisted suspicious activity report for this AML review.</p>

  <div className="sar-actions">
    <select
      value={sarReportType}
      onChange={(event) =>
        setSarReportType(event.target.value as SARReportType)
      }
    >
      <option value="SAR">Suspicious Activity Report (SAR)</option>
      <option value="STR">Suspicious Transaction Report (STR)</option>
    </select>

    <textarea
      value={sarContext}
      onChange={(event) => setSarContext(event.target.value)}
      placeholder="Additional context (optional)"
      rows={3}
      maxLength={3000}
    />

    <button
      type="button"
      disabled={generateSARMutation.isPending}
      onClick={() => generateSARMutation.mutate()}
    >
      {generateSARMutation.isPending ? "Generating..." : `Generate ${sarReportType}`}
    </button>
  </div>

  {sarError && <p className="sar-error">{sarError}</p>}

  {sarReport && (
    <div className="sar-result">
      <h4>{sarReport.reportNumber}</h4>
      <p>Status: {label(sarReport.status)}</p>

      <h4>Executive Summary</h4>
      <p>{sarReport.narrative.executive_summary}</p>

      <h4>Customer Profile</h4>
      <p>{sarReport.narrative.customer_profile}</p>

      <h4>Suspicious Activity</h4>
      <p>{sarReport.narrative.suspicious_activity}</p>

      <h4>Transaction Analysis</h4>
      <p>{sarReport.narrative.transaction_analysis}</p>
    </div>
  )}
</div>


              <p>Assigned to: {assignedName(selectedReview.assignedTo)}</p>
              <p>Created by: {assignedName(selectedReview.createdBy)}</p>
              <p>Reviewed by: {assignedName(selectedReview.reviewedBy)}</p>
              <p>Review note: {selectedReview.reviewNote || "No review note"}</p>
              {selectedReview.reviewedAt && (
                <p>Reviewed at: {dateTime(selectedReview.reviewedAt)}</p>
              )}
            </div>
          </section>
        </div>
      )}

      {pendingChange && (
        <div className="aml-overlay">
          <form className="aml-modal aml-note-modal" onSubmit={submitReviewNote}>
            <div className="aml-modal-header">
              <div>
                <span>REVIEW NOTE REQUIRED</span>
                <h2>{label(pendingChange.status)} review</h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPendingChange(null);
                  setReviewNote("");
                }}
              >
                <X size={19} />
              </button>
            </div>

            <p>
              Add a review note before changing this review to{" "}
              <strong>{label(pendingChange.status)}</strong>.
            </p>

            <textarea
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
              placeholder="Enter the reason for this decision..."
              maxLength={1000}
              rows={5}
              required
            />

            <div className="aml-note-actions">
              <button
                type="button"
                onClick={() => {
                  setPendingChange(null);
                  setReviewNote("");
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={!reviewNote.trim() || statusMutation.isPending}
              >
                {statusMutation.isPending ? "Saving..." : "Confirm update"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}