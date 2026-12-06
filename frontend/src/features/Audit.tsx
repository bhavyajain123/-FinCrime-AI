import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, Search, ChevronLeft, ChevronRight, ShieldAlert } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import { auditService, type AuditLogRecord } from "../services/auditService";
import "./audit.css";

const actionOptions = [
  "created",
  "updated",
  "deleted",
  "assigned",
  "status_changed",
  "login",
  "logout",
  "reviewed",
  "exported",
  "other",
];

const entityOptions = [
  "user",
  "customer",
  "account",
  "transaction",
  "fraud_assessment",
  "case",
  "alert",
  "aml_review",
  "report",
  "system",
];

const humanize = (value?: string) =>
  value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "—";

const formatDate = (value?: string) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const getErrorMessage = (error: unknown) => {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { status?: number; data?: { message?: string } } }).response;
    if (response?.status === 403) return "Access restricted. Audit Trail is currently available to administrators only.";
    if (response?.status === 401) return "Your session has expired. Sign in again to view audit logs.";
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Unable to load audit logs.";
};

const actorName = (record: AuditLogRecord) =>
  typeof record.actor === "object" && record.actor !== null
    ? record.actor.name || record.actor.email || "Unknown user"
    : "Unknown user";

export default function Audit() {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");

  const logsQuery = useQuery({
    queryKey: ["audit-logs", page, search, action, entityType],
    queryFn: () =>
      auditService.list({
        page,
        limit: 20,
        search: search.trim() || undefined,
        action: action || undefined,
        entityType: entityType || undefined,
      }),
    retry: false,
  });

  const logs = logsQuery.data?.logs ?? [];
  const pagination = logsQuery.data?.pagination;

  const detailQuery = useQuery({
    queryKey: ["audit-log", selectedId],
    queryFn: () => auditService.getById(selectedId),
    enabled: Boolean(selectedId),
    retry: false,
  });

  const selectedLog = detailQuery.data;

  const changeFilter = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
    setSelectedId("");
  };

  return (
    <div className="audit-page">
      <PageHeader
        title="Audit trail"
        subtitle="Review recorded user and system events for accountability and investigation."
      />

      <div className="audit-summary">
        <div className="audit-summary-card">
          <span>Total matching events</span>
          <strong>{pagination?.total ?? (logsQuery.isLoading ? "—" : logs.length)}</strong>
        </div>
        <div className="audit-summary-card">
          <span>Events on this page</span>
          <strong>{logs.length}</strong>
        </div>
        <div className="audit-summary-card">
          <span>Current page</span>
          <strong>{pagination?.page ?? page}{pagination?.totalPages ? ` / ${pagination.totalPages}` : ""}</strong>
        </div>
      </div>

      <Panel title="Activity log" subtitle="Live audit records from the backend">
        <div className="audit-toolbar">
          <div className="audit-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => changeFilter(setSearch, event.target.value)}
              placeholder="Search event descriptions..."
              aria-label="Search audit descriptions"
            />
          </div>

          <select
            value={action}
            onChange={(event) => changeFilter(setAction, event.target.value)}
            aria-label="Filter by action"
          >
            <option value="">All actions</option>
            {actionOptions.map((item) => <option key={item} value={item}>{humanize(item)}</option>)}
          </select>

          <select
            value={entityType}
            onChange={(event) => changeFilter(setEntityType, event.target.value)}
            aria-label="Filter by entity type"
          >
            <option value="">All entities</option>
            {entityOptions.map((item) => <option key={item} value={item}>{humanize(item)}</option>)}
          </select>

          <button
            className="audit-refresh"
            type="button"
            onClick={() => void logsQuery.refetch()}
            disabled={logsQuery.isFetching}
          >
            <RefreshCw size={14} className={logsQuery.isFetching ? "audit-spin" : ""} />
            Refresh
          </button>
        </div>

        {logsQuery.isLoading ? (
          <div className="audit-state">Loading audit events...</div>
        ) : logsQuery.isError ? (
          <div className="audit-state audit-error">
            <ShieldAlert size={20} />
            <strong>{getErrorMessage(logsQuery.error)}</strong>
            {getErrorMessage(logsQuery.error).startsWith("Access restricted") && (
              <p>Sign in with an administrator account to review audit records. Backend access controls have not been changed.</p>
            )}
          </div>
        ) : logs.length === 0 ? (
          <div className="audit-state">No audit events match the selected filters.</div>
        ) : (
          <>
            <div className="audit-table-wrap">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((record) => (
                    <tr
                      key={record._id}
                      className={selectedId === record._id ? "audit-row-selected" : ""}
                      onClick={() => setSelectedId(record._id)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedId(record._id);
                        }
                      }}
                    >
                      <td>{formatDate(record.createdAt)}</td>
                      <td>
                        <strong>{actorName(record)}</strong>
                        {typeof record.actor === "object" && record.actor?.email && (
                          <small>{record.actor.email}</small>
                        )}
                      </td>
                      <td><Badge value={humanize(record.action)} /></td>
                      <td>{humanize(record.entityType)}</td>
                      <td className="audit-description">{record.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="audit-pagination">
              <span>
                {pagination?.total ?? logs.length} total events · Page {pagination?.page ?? page} of {Math.max(1, pagination?.totalPages ?? 1)}
              </span>
              <div>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1 || logsQuery.isFetching}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={15} /> Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={page >= (pagination?.totalPages ?? 1) || logsQuery.isFetching}
                  aria-label="Next page"
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </Panel>

      {selectedId && (
        <Panel title="Audit event details" subtitle="Select an event from the activity log to inspect its recorded metadata">
          {detailQuery.isLoading ? (
            <div className="audit-state">Loading event details...</div>
          ) : detailQuery.isError ? (
            <div className="audit-state audit-error">{getErrorMessage(detailQuery.error)}</div>
          ) : selectedLog ? (
            <div className="audit-detail-grid">
              <div><span>Event ID</span><strong>{selectedLog._id}</strong></div>
              <div><span>Actor</span><strong>{actorName(selectedLog)}</strong></div>
              <div><span>Actor email</span><strong>{typeof selectedLog.actor === "object" ? selectedLog.actor.email || "Not recorded" : "Not recorded"}</strong></div>
              <div><span>Role</span><strong>{typeof selectedLog.actor === "object" ? humanize(selectedLog.actor.role) : "Not recorded"}</strong></div>
              <div><span>Action</span><strong>{humanize(selectedLog.action)}</strong></div>
              <div><span>Entity type</span><strong>{humanize(selectedLog.entityType)}</strong></div>
              <div><span>Entity ID</span><strong>{selectedLog.entityId || "Not recorded"}</strong></div>
              <div><span>Timestamp</span><strong>{formatDate(selectedLog.createdAt)}</strong></div>
              <div><span>IP address</span><strong>{selectedLog.ipAddress || "Not recorded"}</strong></div>
              <div className="audit-detail-wide"><span>Description</span><strong>{selectedLog.description}</strong></div>
              <div className="audit-detail-wide"><span>User agent</span><strong>{selectedLog.userAgent || "Not recorded"}</strong></div>
              <div className="audit-detail-wide">
                <span>Recorded changes</span>
                {selectedLog.changes?.length ? (
                  <div className="audit-changes">
                    {selectedLog.changes.map((change, index) => (
                      <div key={`${change.field}-${index}`}>
                        <strong>{change.field}</strong>
                        <span>{change.oldValue ?? "—"} → {change.newValue ?? "—"}</span>
                      </div>
                    ))}
                  </div>
                ) : <strong>No field-level changes recorded</strong>}
              </div>
            </div>
          ) : null}
        </Panel>
      )}
    </div>
  );
}
