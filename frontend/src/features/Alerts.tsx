
import { useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import axios from "axios";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Search from "../components/ui/Search";
import Table from "../components/ui/Table";
import Badge from "../components/ui/Badge";
import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";

import {
  alertService,
  type AlertRecord,
  type AlertStatus,
} from "../services/alertService";

import { dateTime } from "../utils/format";
import { useToastStore } from "../store/useToastStore";

const statusLabels: Record<AlertStatus, string> = {
  open: "Open",
  acknowledged: "Acknowledged",
  investigating: "Investigating",
  resolved: "Resolved",
  false_positive: "False Positive",
};

const transitions: Record<AlertStatus, AlertStatus[]> = {
  open: ["acknowledged", "investigating"],
  acknowledged: ["investigating", "resolved", "false_positive"],
  investigating: ["resolved", "false_positive"],
  resolved: [],
  false_positive: [],
};

function getAssignedUser(alert: AlertRecord) {
  return alert.assignedTo &&
    typeof alert.assignedTo === "object"
    ? alert.assignedTo
    : undefined;
}

export default function Alerts() {
  const queryClient = useQueryClient();
  const toast = useToastStore((state) => state.show);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selected, setSelected] = useState<AlertRecord | null>(null);

  const [resolutionAlert, setResolutionAlert] =
    useState<AlertRecord | null>(null);

  const [resolutionStatus, setResolutionStatus] =
    useState<AlertStatus | null>(null);

  const [resolutionNote, setResolutionNote] = useState("");
  const [actionError, setActionError] = useState("");

  const alertsQuery = useQuery({
    queryKey: ["alerts"],
    queryFn: alertService.list,
    refetchInterval: 30000,
    retry: 1,
  });

  const usersQuery = useQuery({
    queryKey: ["assignable-users"],
    queryFn: alertService.assignees,
    retry: 1,
  });

  const invalidateAlerts = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["alerts"],
    });
  };

  const assignMutation = useMutation({
    mutationFn: ({
      alertId,
      userId,
    }: {
      alertId: string;
      userId: string;
    }) => alertService.assign(alertId, userId),

    onSuccess: async () => {
      await invalidateAlerts();
      toast("Alert assigned successfully");
    },

    onError: (error) => {
      toast(
        axios.isAxiosError(error)
          ? error.response?.data?.message || "Alert assignment failed"
          : "Alert assignment failed"
      );
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      alertId,
      status,
      resolutionNote,
    }: {
      alertId: string;
      status: AlertStatus;
      resolutionNote?: string;
    }) =>
      alertService.updateStatus(alertId, {
        status,
        resolutionNote,
      }),

    onSuccess: async () => {
      await invalidateAlerts();
      setSelected(null);
      setResolutionAlert(null);
      setResolutionStatus(null);
      setResolutionNote("");
      setActionError("");
      toast("Alert status updated successfully");
    },

    onError: (error) => {
      setActionError(
        axios.isAxiosError(error)
          ? error.response?.data?.message || "Status update failed"
          : "Status update failed"
      );
    },
  });

  const alerts = alertsQuery.data?.alerts ?? [];

  const filtered = useMemo(() => {
    return alerts.filter((alert) => {
      const assigned = getAssignedUser(alert);

      const text = [
        alert.alertNumber,
        alert.title,
        alert.message,
        alert.category,
        alert.sourceType ?? "",
        alert.sourceId ?? "",
        assigned?.name ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return (
        text.includes(search.toLowerCase()) &&
        (
          statusFilter === "All" ||
          alert.status === statusFilter
        )
      );
    });
  }, [alerts, search, statusFilter]);

  const handleStatusChange = (
    alert: AlertRecord,
    status: AlertStatus
  ) => {
    if (status === "resolved" || status === "false_positive") {
      setResolutionAlert(alert);
      setResolutionStatus(status);
      setResolutionNote("");
      setActionError("");
      return;
    }

    statusMutation.mutate({
      alertId: alert._id,
      status,
    });
  };

  const confirmResolution = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!resolutionAlert || !resolutionStatus) return;

    if (!resolutionNote.trim()) {
      setActionError("A resolution note is required");
      return;
    }

    statusMutation.mutate({
      alertId: resolutionAlert._id,
      status: resolutionStatus,
      resolutionNote: resolutionNote.trim(),
    });
  };

  if (alertsQuery.isLoading) {
    return (
      <>
        <PageHeader
          title="Alert triage"
          subtitle="Loading live alerts from FinCrime-AI."
        />
        <Panel title="Loading alert queue">
          <p>Fetching MongoDB alert records...</p>
        </Panel>
      </>
    );
  }

  if (alertsQuery.isError) {
    const status = axios.isAxiosError(alertsQuery.error)
      ? alertsQuery.error.response?.status
      : undefined;

    return (
      <>
        <PageHeader
          title="Alert triage"
          subtitle="Unable to retrieve alert records."
        />
        <Panel title="Alert service unavailable">
          <p>
            {status === 401
              ? "Your session has expired. Sign in again."
              : status === 403
                ? "Your account does not have access to alert management."
                : "Check the backend API and try again."}
          </p>
          <Button onClick={() => alertsQuery.refetch()}>
            Retry
          </Button>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Alert triage"
        subtitle="Manage real fraud, AML and transaction alerts."
      />

      <Panel
        title="Alert queue"
        subtitle={`${filtered.length} matching alerts · ${alertsQuery.data?.pagination.total ?? alerts.length} total records`}
      >
        <div className="toolbar">
          <Search
            value={search}
            onChange={setSearch}
            placeholder="Search alert, source, category..."
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <Table
          heads={[
            "Alert",
            "Category",
            "Source",
            "Severity",
            "Assigned to",
            "Status",
            "Created",
            "Details",
          ]}
        >
          {filtered.map((alert) => {
            const assigned = getAssignedUser(alert);

            return (
              <tr key={alert._id}>
                <td>
                  <b>{alert.title}</b>
                  <small>{alert.alertNumber}</small>
                </td>

                <td>
                  <Badge value={alert.category} />
                </td>

                <td>
                  {alert.sourceType ?? "Manual"}
                  <small>{alert.sourceId ?? "No linked record"}</small>
                </td>

                <td>
                  <Badge value={alert.severity} />
                </td>

                <td>
                  <select
                    value={assigned?._id ?? ""}
                    disabled={
                      usersQuery.isLoading ||
                      assignMutation.isPending ||
                      alert.status === "resolved" ||
                      alert.status === "false_positive"
                    }
                    onChange={(event) => {
                      if (event.target.value) {
                        assignMutation.mutate({
                          alertId: alert._id,
                          userId: event.target.value,
                        });
                      }
                    }}
                  >
                    <option value="">
                      {assigned ? "Select assignee" : "Unassigned"}
                    </option>

                    {(usersQuery.data ?? []).map((user) => (
                      <option key={user._id} value={user._id}>
                        {user.name} ({user.role})
                      </option>
                    ))}
                  </select>

                  {assigned && <small>{assigned.email}</small>}
                </td>

                <td>
                  <select
                    value={alert.status}
                    disabled={
                      statusMutation.isPending ||
                      transitions[alert.status].length === 0
                    }
                    onChange={(event) =>
                      handleStatusChange(
                        alert,
                        event.target.value as AlertStatus
                      )
                    }
                  >
                    <option value={alert.status}>
                      {statusLabels[alert.status]}
                    </option>

                    {transitions[alert.status].map((nextStatus) => (
                      <option key={nextStatus} value={nextStatus}>
                        {statusLabels[nextStatus]}
                      </option>
                    ))}
                  </select>
                </td>

                <td>{dateTime(alert.createdAt)}</td>

                <td>
                  <Button onClick={() => setSelected(alert)}>
                    View
                  </Button>
                </td>
              </tr>
            );
          })}
        </Table>

        {filtered.length === 0 && (
          <p>No alerts match your search or status filter.</p>
        )}

        {usersQuery.isError && (
          <p className="error">
            Assignee list could not be loaded. Alert viewing and status
            updates remain available.
          </p>
        )}
      </Panel>

      {selected && (
        <Modal
          title={selected.title}
          onClose={() => setSelected(null)}
        >
          <div className="details">
            <span>Alert number</span>
            <b>{selected.alertNumber}</b>

            <span>Category</span>
            <b>{selected.category}</b>

            <span>Severity</span>
            <b>{selected.severity}</b>

            <span>Status</span>
            <b>{statusLabels[selected.status]}</b>

            <span>Source</span>
            <b>{selected.sourceType ?? "Manual"}</b>

            <span>Source ID</span>
            <b>{selected.sourceId ?? "Not linked"}</b>

            <span>Assigned to</span>
            <b>{getAssignedUser(selected)?.name ?? "Unassigned"}</b>

            <span>Created</span>
            <b>{dateTime(selected.createdAt)}</b>
          </div>

          <p>{selected.message}</p>

          {selected.resolutionNote && (
            <p>
              <b>Resolution note:</b> {selected.resolutionNote}
            </p>
          )}
        </Modal>
      )}

      {resolutionAlert && resolutionStatus && (
        <Modal
          title={
            resolutionStatus === "resolved"
              ? "Resolve alert"
              : "Mark as false positive"
          }
          onClose={() => {
            setResolutionAlert(null);
            setResolutionStatus(null);
            setResolutionNote("");
            setActionError("");
          }}
        >
          <form className="form" onSubmit={confirmResolution}>
            <p>
              {resolutionAlert.alertNumber}: {resolutionAlert.title}
            </p>

            <label>
              Resolution note
              <textarea
                rows={4}
                value={resolutionNote}
                onChange={(event) => setResolutionNote(event.target.value)}
                placeholder="Explain the investigation outcome..."
                required
              />
            </label>

            {actionError && (
              <small className="error">{actionError}</small>
            )}

            <div className="modal-actions">
              <Button
                onClick={() => {
                  setResolutionAlert(null);
                  setResolutionStatus(null);
                  setResolutionNote("");
                  setActionError("");
                }}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant="primary"
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending
                  ? "Saving..."
                  : "Confirm"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
