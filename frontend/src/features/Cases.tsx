import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  Search,
  RefreshCw,
  BriefcaseBusiness,
  ShieldAlert,
  Clock3,
  Eye,
  X,
  Plus,
  FileText,
  ExternalLink,
  AlertCircle,
  Download,
} from "lucide-react";

import {
  caseService,
  type CaseRecord,
  type CaseStatus,
  type CaseUser,
  type CaseEvidence,
} from "../services/caseService";

import { useAppStore } from "../store/useAppStore";

import "./cases.css";

const transitions: Record<CaseStatus, CaseStatus[]> = {
  open: ["under_review"],
  under_review: ["open", "resolved"],
  resolved: ["under_review", "closed"],
  closed: [],
};

const label = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    return "—";
  }

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const userName = (value?: CaseUser | string | null) =>
  typeof value === "object" && value
    ? value.name
    : value
      ? value
      : "Unassigned";

const userId = (value?: CaseUser | string | null) =>
  typeof value === "string" ? value : value?._id ?? "";

const transactionValue = (value: CaseRecord["transaction"]) =>
  typeof value === "object" && value
    ? value
    : null;

const assessmentValue = (value: CaseRecord["assessment"]) =>
  typeof value === "object" && value
    ? value
    : null;

const formatAmount = (amountMinor: number, currency: string) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);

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

    if (response?.data?.message) {
      return response.data.message;
    }
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong";
};

export default function Cases() {
  const queryClient = useQueryClient();
  const user = useAppStore((state) => state.user);

  const canAssign =
    user?.role === "Admin" || user?.role === "Analyst";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CaseStatus | "">("");
  const [priority, setPriority] = useState<"high" | "critical" | "">("");
  const [page, setPage] = useState(1);

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  const [note, setNote] = useState("");

  const [evidenceTitle, setEvidenceTitle] = useState("");
  const [evidenceType, setEvidenceType] =
    useState<CaseEvidence["evidenceType"]>("document");
  const [evidenceDescription, setEvidenceDescription] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  const [actionError, setActionError] = useState("");
const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
const [downloadingEvidenceId, setDownloadingEvidenceId] =
  useState<string | null>(null);


  const casesQuery = useQuery({
    queryKey: ["cases", page, status, priority],
    queryFn: () =>
      caseService.list({
        page,
        limit: 20,
        status: status || undefined,
        priority: priority || undefined,
      }),
    refetchInterval: 30000,
  });

  const assigneesQuery = useQuery({
    queryKey: ["case-assignees"],
    queryFn: caseService.assignees,
    enabled: Boolean(canAssign),
  });

  const detailQuery = useQuery({
    queryKey: ["case-detail", selectedCaseId],
    queryFn: () => caseService.getById(selectedCaseId!),
    enabled: Boolean(selectedCaseId),
  });

  const cases = casesQuery.data?.cases ?? [];
  const pagination = casesQuery.data?.pagination;
  const assignees = assigneesQuery.data ?? [];

  const filteredCases = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return cases;

    return cases.filter((item) => {
      const transaction = transactionValue(item.transaction);

      return [
        item.caseNumber,
        item.summary,
        item.status,
        item.priority,
        transaction?.transactionReference ?? "",
        userName(item.assignedTo),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [cases, search]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["cases"] });

    if (selectedCaseId) {
      await queryClient.invalidateQueries({
        queryKey: ["case-detail", selectedCaseId],
      });
    }
  };

  const handleMutationError = (error: unknown) => {
    setActionError(errorMessage(error));
  };

  const assignMutation = useMutation({
    mutationFn: ({
      caseId,
      assignedTo,
    }: {
      caseId: string;
      assignedTo: string;
    }) => caseService.assign(caseId, assignedTo),

    onSuccess: async () => {
      setActionError("");
      await refresh();
    },

    onError: handleMutationError,
  });

  const statusMutation = useMutation({
    mutationFn: ({
      caseId,
      status,
    }: {
      caseId: string;
      status: CaseStatus;
    }) => caseService.updateStatus(caseId, { status }),

    onSuccess: async () => {
      setActionError("");
      await refresh();
    },

    onError: handleMutationError,
  });

  const noteMutation = useMutation({
    mutationFn: ({
      caseId,
      message,
    }: {
      caseId: string;
      message: string;
    }) => caseService.addNote(caseId, message),

    onSuccess: async () => {
      setNote("");
      setActionError("");
      await refresh();
    },

    onError: handleMutationError,
  });

  const evidenceMutation = useMutation({
    mutationFn: ({
      caseId,
      payload,
    }: {
      caseId: string;
      payload: {
        title: string;
        evidenceType: CaseEvidence["evidenceType"];
        description?: string;
        referenceUrl?: string;
      };
    }) => caseService.addEvidence(caseId, payload),

    onSuccess: async () => {
      setEvidenceTitle("");
      setEvidenceDescription("");
      setEvidenceUrl("");
      setEvidenceType("document");
      setActionError("");
      await refresh();
    },

    onError: handleMutationError,
  });

  const uploadMutation = useMutation({
  mutationFn: ({
    caseId,
    file,
    title,
    description,
  }: {
    caseId: string;
    file: File;
    title: string;
    description?: string;
  }) =>
    caseService.uploadEvidence(
      caseId,
      file,
      title,
      description
    ),

  onSuccess: async () => {
    setEvidenceTitle("");
    setEvidenceDescription("");
    setEvidenceUrl("");
    setEvidenceFile(null);
    setEvidenceType("document");
    setActionError("");

    await refresh();
  },

  onError: handleMutationError,
});

  const selectedCase = detailQuery.data;

  const submitNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedCaseId || !note.trim()) return;

    noteMutation.mutate({
      caseId: selectedCaseId,
      message: note.trim(),
    });
  };
const submitEvidence = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  if (!selectedCaseId || !evidenceTitle.trim()) return;

  setActionError("");

  if (evidenceFile) {
    uploadMutation.mutate({
      caseId: selectedCaseId,
      file: evidenceFile,
      title: evidenceTitle.trim(),
      description: evidenceDescription.trim() || undefined,
    });

    return;
  }

  if (evidenceUrl.trim()) {
    evidenceMutation.mutate({
      caseId: selectedCaseId,
      payload: {
        title: evidenceTitle.trim(),
        evidenceType,
        description: evidenceDescription.trim() || undefined,
        referenceUrl: evidenceUrl.trim(),
      },
    });

    return;
  }

  setActionError("Select an evidence file or enter a reference URL.");
};

const handleDownloadEvidence = async (item: CaseEvidence) => {
  if (!selectedCaseId || !item.fileName) return;

  try {
    setActionError("");
    setDownloadingEvidenceId(item._id);

    await caseService.downloadEvidence(
      selectedCaseId,
      item._id,
      item.originalName
    );
  } catch (error) {
    setActionError(errorMessage(error));
  } finally {
    setDownloadingEvidenceId(null);
  }
};

  return (
    <div className="cases-page">
      <div className="cases-heading">
        <div>
          <div className="cases-eyebrow">INVESTIGATION WORKSPACE</div>
          <h1>Case Management</h1>
          <p>
            Review fraud investigations, manage assignments and document
            investigation activity.
          </p>
        </div>

        <button
          className="cases-refresh"
          onClick={() => refresh()}
          disabled={casesQuery.isFetching}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="cases-summary">
        <div className="cases-summary-card">
          <div className="cases-summary-icon">
            <BriefcaseBusiness size={19} />
          </div>
          <div>
            <span>Total cases</span>
            <strong>{pagination?.total ?? 0}</strong>
          </div>
        </div>

        <div className="cases-summary-card">
          <div className="cases-summary-icon">
            <ShieldAlert size={19} />
          </div>
          <div>
            <span>High-priority on this page</span>
            <strong>
              {cases.filter(
                (item) =>
                  item.priority === "high" ||
                  item.priority === "critical"
              ).length}
            </strong>
          </div>
        </div>

        <div className="cases-summary-card">
          <div className="cases-summary-icon">
            <Clock3 size={19} />
          </div>
          <div>
            <span>Under investigation on this page</span>
            <strong>
              {cases.filter((item) => item.status === "under_review").length}
            </strong>
          </div>
        </div>
      </div>

      <section className="cases-panel">
        <div className="cases-panel-header">
          <div>
            <h2>Investigation queue</h2>
            <p>
              {casesQuery.isLoading
                ? "Loading cases..."
                : `${filteredCases.length} cases shown · ${pagination?.total ?? 0} total records`}
            </p>
          </div>
        </div>

        <div className="cases-filters">
          <div className="cases-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search case, transaction or investigator..."
            />
          </div>

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CaseStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="under_review">Under review</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          <select
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value as "high" | "critical" | "");
              setPage(1);
            }}
          >
            <option value="">All priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
          </select>
        </div>

        {actionError && (
          <div className="cases-error" role="alert">
            <AlertCircle size={16} />
            {actionError}
          </div>
        )}

        {casesQuery.isLoading ? (
          <div className="cases-state">Loading investigation cases...</div>
        ) : casesQuery.isError ? (
          <div className="cases-state cases-error-text">
            {errorMessage(casesQuery.error)}
          </div>
        ) : filteredCases.length === 0 ? (
          <div className="cases-state">
            No investigation cases found.
          </div>
        ) : (
          <div className="cases-table-wrap">
            <table className="cases-table">
              <thead>
                <tr>
                  <th>CASE</th>
                  <th>TRANSACTION</th>
                  <th>RISK</th>
                  <th>PRIORITY</th>
                  <th>ASSIGNED TO</th>
                  <th>STATUS</th>
                  <th>CREATED</th>
                  <th>DETAILS</th>
                </tr>
              </thead>

              <tbody>
                {filteredCases.map((item) => {
                  const transaction = transactionValue(item.transaction);
                  const isCompleted =
                    item.status === "resolved" || item.status === "closed";

                  return (
                    <tr key={item._id}>
                      <td>
                        <strong>{item.caseNumber}</strong>
                        <small>{item.summary}</small>
                      </td>

                      <td>
                        <strong>
                          {transaction?.transactionReference ?? "Transaction"}
                        </strong>
                        <small>
                          {transaction
                            ? label(transaction.type)
                            : "Details unavailable"}
                        </small>
                      </td>

                      <td>
                        <strong>{item.riskScore}/100</strong>
                      </td>

                      <td>
                        <span className={`case-priority ${item.priority}`}>
                          {label(item.priority)}
                        </span>
                      </td>

                      <td>
                        {canAssign && !isCompleted ? (
                          <select
                            className="cases-inline-select"
                            value={userId(item.assignedTo)}
                            disabled={assignMutation.isPending}
                            onChange={(event) => {
                              if (event.target.value) {
                                assignMutation.mutate({
                                  caseId: item._id,
                                  assignedTo: event.target.value,
                                });
                              }
                            }}
                          >
                            <option value="" disabled>
                              Unassigned
                            </option>

                            {assignees.map((assignee) => (
                              <option
                                key={assignee._id}
                                value={assignee._id}
                              >
                                {assignee.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span>{userName(item.assignedTo)}</span>
                        )}
                        <small>
                          {typeof item.assignedTo === "object" &&
                          item.assignedTo
                            ? item.assignedTo.email
                            : ""}
                        </small>
                      </td>

                      <td>
                        <select
                          className="cases-inline-select"
                          value={item.status}
                          disabled={
                            transitions[item.status].length === 0 ||
                            statusMutation.isPending
                          }
                          onChange={(event) =>
                            statusMutation.mutate({
                              caseId: item._id,
                              status: event.target.value as CaseStatus,
                            })
                          }
                        >
                          <option value={item.status}>
                            {label(item.status)}
                          </option>

                          {transitions[item.status].map((nextStatus) => (
                            <option key={nextStatus} value={nextStatus}>
                              {label(nextStatus)}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>{dateTime(item.createdAt)}</td>

                      <td>
                        <button
                          className="cases-view-button"
                          onClick={() => {
                            setActionError("");
                            setSelectedCaseId(item._id);
                          }}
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

        <div className="cases-pagination">
          <span>
            Page {pagination?.page ?? 1} of {pagination?.totalPages ?? 1}
          </span>

          <div>
            <button
              disabled={page <= 1 || casesQuery.isFetching}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>

            <button
              disabled={
                page >= (pagination?.totalPages ?? 1) ||
                casesQuery.isFetching
              }
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selectedCaseId && (
        <div
          className="cases-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedCaseId(null);
              setActionError("");
            }
          }}
        >
          <section className="cases-modal">
            <div className="cases-modal-header">
              <div>
                <span>INVESTIGATION CASE</span>
                <h2>
                  {selectedCase?.caseNumber ?? "Loading case..."}
                </h2>
              </div>

              <button
                onClick={() => {
                  setSelectedCaseId(null);
                  setActionError("");
                }}
              >
                <X size={19} />
              </button>
            </div>

            {detailQuery.isLoading ? (
              <div className="cases-state">Loading case details...</div>
            ) : detailQuery.isError ? (
              <div className="cases-state cases-error-text">
                {errorMessage(detailQuery.error)}
              </div>
            ) : selectedCase ? (
              <>
                {actionError && (
                  <div className="cases-error" role="alert">
                    <AlertCircle size={16} />
                    {actionError}
                  </div>
                )}

                <div className="cases-detail-grid">
                  <div>
                    <span>Status</span>
                    <strong>{label(selectedCase.status)}</strong>
                  </div>

                  <div>
                    <span>Priority</span>
                    <strong>{label(selectedCase.priority)}</strong>
                  </div>

                  <div>
                    <span>Risk score</span>
                    <strong>{selectedCase.riskScore}/100</strong>
                  </div>

                  <div>
                    <span>Assigned investigator</span>
                    <strong>{userName(selectedCase.assignedTo)}</strong>
                  </div>

                  <div>
                    <span>Created by</span>
                    <strong>{userName(selectedCase.createdBy)}</strong>
                  </div>

                  <div>
                    <span>Created at</span>
                    <strong>{dateTime(selectedCase.createdAt)}</strong>
                  </div>
                </div>

                <div className="cases-detail-section">
                  <h3>Case summary</h3>
                  <p>{selectedCase.summary}</p>
                </div>

                <div className="cases-detail-section">
                  <h3>Transaction details</h3>

                  {transactionValue(selectedCase.transaction) ? (
                    <>
                      <p>
                        Reference:{" "}
                        <strong>
                          {transactionValue(selectedCase.transaction)!
                            .transactionReference}
                        </strong>
                      </p>

                      <p>
                        Type:{" "}
                        {label(
                          transactionValue(selectedCase.transaction)!.type
                        )}
                      </p>

                      <p>
                        Amount:{" "}
                        {formatAmount(
                          transactionValue(selectedCase.transaction)!.amountMinor,
                          transactionValue(selectedCase.transaction)!.currency
                        )}
                      </p>

            <p>
  Transaction status:{" "}
  {transactionValue(selectedCase.transaction)?.status
    ? label(transactionValue(selectedCase.transaction)!.status)
    : "Not recorded"}
</p>
                    </>
                  ) : (
                    <p>Transaction details are unavailable.</p>
                  )}
                </div>

                <div className="cases-detail-section">
                  <h3>Fraud assessment</h3>

                  {assessmentValue(selectedCase.assessment) ? (
                    <>
                      <p>
                        Risk level:{" "}
                        {label(
                          assessmentValue(selectedCase.assessment)!.riskLevel
                        )}
                      </p>

                      <p>
                        Recommendation:{" "}
                        {label(
                          assessmentValue(selectedCase.assessment)!
                            .recommendation
                        )}
                      </p>

                      <ul>
                        {assessmentValue(selectedCase.assessment)!.factors.map(
                          (factor, index) => (
                            <li key={`${factor.code}-${index}`}>
                              <strong>{factor.code}</strong>
                              {" — "}
                              {factor.description}
                              {" ("}
                              {factor.points} points)
                            </li>
                          )
                        )}
                      </ul>
                    </>
                  ) : (
                    <p>Assessment details are unavailable.</p>
                  )}
                </div>

                <div className="cases-detail-section">
                  <h3>Investigation notes</h3>

                  {selectedCase.notes?.length ? (
                    <div className="cases-activity-list">
                      {selectedCase.notes.map((item) => (
                        <article key={item._id}>
                          <div className="cases-activity-top">
                            <strong>{userName(item.author)}</strong>
                            <small>{dateTime(item.createdAt)}</small>
                          </div>
                          <p>{item.message}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No investigation notes yet.</p>
                  )}

                  <form
                    className="cases-action-form"
                    onSubmit={submitNote}
                  >
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Add an investigation note..."
                      rows={3}
                      maxLength={2000}
                      required
                    />

                    <button
                      type="submit"
                      disabled={!note.trim() || noteMutation.isPending}
                    >
                      <Plus size={14} />
                      {noteMutation.isPending ? "Adding..." : "Add note"}
                    </button>
                  </form>
                </div>

                <div className="cases-detail-section">
                  <h3>Evidence</h3>

                  {selectedCase.evidence?.length ? (
                    <div className="cases-evidence-list">
                      {selectedCase.evidence.map((item) => (
  <article key={item._id}>
    <FileText size={17} />

    <div>
      <strong>{item.title}</strong>

      <small>
        {label(item.evidenceType)} · {dateTime(item.createdAt)}
      </small>

      {item.originalName && (
        <small>
          File: {item.originalName}
          {item.fileSize
            ? ` · ${(item.fileSize / 1024).toFixed(1)} KB`
            : ""}
        </small>
      )}

      {item.description && <p>{item.description}</p>}

      {item.fileName && (
        <button
          type="button"
          className="cases-download-button"
          disabled={downloadingEvidenceId === item._id}
          onClick={() => handleDownloadEvidence(item)}
        >
          <Download size={13} />

          {downloadingEvidenceId === item._id
            ? "Downloading..."
            : "Download file"}
        </button>
      )}

      {!item.fileName && item.referenceUrl && (
        <a
          href={item.referenceUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open evidence <ExternalLink size={12} />
        </a>
      )}
    </div>
  </article>
))}
                    </div>
                  ) : (
                    <p>No evidence has been added.</p>
                  )}

                  <form
                    className="cases-action-form"
                    onSubmit={submitEvidence}
                  >
                    <input
                      value={evidenceTitle}
                      onChange={(event) =>
                        setEvidenceTitle(event.target.value)
                      }
                      placeholder="Evidence title"
                      maxLength={150}
                      required
                    />

                    <select
                      value={evidenceType}
                      onChange={(event) =>
                        setEvidenceType(
                          event.target.value as CaseEvidence["evidenceType"]
                        )
                      }
                    >
                      <option value="document">Document</option>
                      <option value="screenshot">Screenshot</option>
                      <option value="statement">Statement</option>
                      <option value="other">Other</option>
                    </select>

                    <input
                      value={evidenceDescription}
                      onChange={(event) =>
                        setEvidenceDescription(event.target.value)
                      }
                      placeholder="Evidence description (optional)"
                      maxLength={1000}
                    />
                    <label className="cases-file-label">
  <FileText size={15} />

  <span>
    {evidenceFile
      ? evidenceFile.name
      : "Choose evidence file"}
  </span>

  <input
    type="file"
    onChange={(event) =>
      setEvidenceFile(event.target.files?.[0] ?? null)
    }
  />
</label>

{evidenceFile && (
  <small className="cases-file-info">
    {(evidenceFile.size / 1024).toFixed(1)} KB selected
    <button
      type="button"
      onClick={() => setEvidenceFile(null)}
    >
      Remove
    </button>
  </small>
)}

                    <input
                      value={evidenceUrl}
                      onChange={(event) => setEvidenceUrl(event.target.value)}
                      placeholder="Evidence URL (optional)"
                      type="url"
                    />

 <button
  type="submit"
  disabled={
    !evidenceTitle.trim() ||
    (!evidenceFile && !evidenceUrl.trim()) ||
    evidenceMutation.isPending ||
    uploadMutation.isPending
  }
>
  <Plus size={14} />

  {uploadMutation.isPending
    ? "Uploading..."
    : evidenceMutation.isPending
      ? "Saving..."
      : evidenceFile
        ? "Upload evidence"
        : "Add evidence reference"}
</button>
                  </form>
                </div>

                <div className="cases-detail-section">
                  <h3>Status history</h3>

                  {selectedCase.statusHistory?.length ? (
                    <div className="cases-activity-list">
                      {selectedCase.statusHistory.map((item) => (
                        <article key={item._id}>
                          <div className="cases-activity-top">
                            <strong>
                              {item.fromStatus
                                ? label(item.fromStatus)
                                : "Created"}
                              {" → "}
                              {label(item.toStatus)}
                            </strong>
                            <small>{dateTime(item.changedAt)}</small>
                          </div>

                          <p>By {userName(item.changedBy)}</p>

                          {item.note && <p>{item.note}</p>}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No status history available.</p>
                  )}
                </div>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}