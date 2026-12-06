import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, RefreshCw, ShieldAlert, Wallet, FileText, Activity } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import { useToastStore } from "../store/useToastStore";
import {
  notificationService,
  type NotificationType,
} from "../services/notificationService";

import "./notifications.css";

const PAGE_SIZE = 10;

type ReadFilter = "all" | "unread" | "read";
type TypeFilter = "all" | NotificationType;

const typeLabels: Record<NotificationType, string> = {
  fraud: "Fraud",
  alert: "Alert",
  aml: "AML",
  case: "Case",
  transaction: "Transaction",
  system: "System",
};

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
};

const errorMessage = (error: unknown) => {
  if (error && typeof error === "object" && "response" in error) {
    const response = (
      error as { response?: { data?: { message?: string } } }
    ).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
};

const TypeIcon = ({ type }: { type: NotificationType }) => {
  if (type === "fraud" || type === "alert") return <ShieldAlert size={17} />;
  if (type === "transaction") return <Wallet size={17} />;
  if (type === "aml" || type === "case") return <FileText size={17} />;
  return <Activity size={17} />;
};

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState<ReadFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const queryClient = useQueryClient();
  const toast = useToastStore((state) => state.show);

  const filters = {
    page,
    limit: PAGE_SIZE,
    ...(readFilter === "all" ? {} : { isRead: readFilter === "read" }),
    ...(typeFilter === "all" ? {} : { type: typeFilter }),
  };

  const notificationsQuery = useQuery({
    queryKey: ["notifications", filters],
    queryFn: () => notificationService.list(filters),
    refetchInterval: 30000,
    retry: 1,
  });

  const unreadQuery = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: notificationService.getUnreadCount,
    refetchInterval: 30000,
    retry: 1,
  });

  const refreshNotifications = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications-unread-count"] }),
    ]);
  };

  const markReadMutation = useMutation({
    mutationFn: notificationService.markAsRead,
    onSuccess: async () => {
      toast("Notification marked as read");
      await refreshNotifications();
    },
    onError: (error) => toast(errorMessage(error)),
  });

  const markAllMutation = useMutation({
    mutationFn: notificationService.markAllAsRead,
    onSuccess: async (result) => {
      toast(`${result.modifiedCount} notifications marked as read`);
      setPage(1);
      await refreshNotifications();
    },
    onError: (error) => toast(errorMessage(error)),
  });

  const result = notificationsQuery.data;
  const notifications = result?.notifications ?? [];
  const pagination = result?.pagination;
  const totalPages = pagination?.totalPages ?? 1;
  const unreadCount = unreadQuery.data ?? result?.unreadCount ?? 0;

  return (
    <div className="notifications-page">
      <PageHeader
        title="Notifications"
        subtitle="Review alerts and activity notifications linked to your account."
      />

      <div className="notifications-summary">
        <div className="notifications-summary-card">
          <Bell size={19} />
          <div>
            <span>Unread notifications</span>
            <strong>{unreadQuery.isLoading ? "…" : unreadCount}</strong>
          </div>
        </div>
        <div className="notifications-summary-card">
          <Activity size={19} />
          <div>
            <span>Total matching notifications</span>
            <strong>{pagination?.total ?? 0}</strong>
          </div>
        </div>
        <div className="notifications-summary-card">
          <CheckCheck size={19} />
          <div>
            <span>Current page</span>
            <strong>{page} / {totalPages}</strong>
          </div>
        </div>
      </div>

      <Panel
        title="Notification inbox"
        subtitle="Live notifications for the authenticated user."
      >
        <div className="notifications-toolbar">
          <label>
            <span>Read status</span>
            <select
              value={readFilter}
              onChange={(event) => {
                setReadFilter(event.target.value as ReadFilter);
                setPage(1);
              }}
            >
              <option value="all">All notifications</option>
              <option value="unread">Unread only</option>
              <option value="read">Read only</option>
            </select>
          </label>

          <label>
            <span>Notification type</span>
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as TypeFilter);
                setPage(1);
              }}
            >
              <option value="all">All types</option>
              {Object.entries(typeLabels).map(([value, name]) => (
                <option key={value} value={value}>{name}</option>
              ))}
            </select>
          </label>

          <div className="notifications-toolbar-actions">
            <button
              type="button"
              className="notifications-button secondary"
              onClick={() => void refreshNotifications()}
              disabled={notificationsQuery.isFetching || unreadQuery.isFetching}
            >
              <RefreshCw size={14} className={notificationsQuery.isFetching ? "notifications-spin" : ""} />
              Refresh
            </button>
            <button
              type="button"
              className="notifications-button primary"
              onClick={() => markAllMutation.mutate()}
              disabled={unreadCount === 0 || markAllMutation.isPending}
            >
              <CheckCheck size={14} />
              {markAllMutation.isPending ? "Updating..." : "Mark all as read"}
            </button>
          </div>
        </div>

        {notificationsQuery.isLoading ? (
          <div className="notifications-state">Loading notifications...</div>
        ) : notificationsQuery.isError ? (
          <div className="notifications-state error">{errorMessage(notificationsQuery.error)}</div>
        ) : notifications.length === 0 ? (
          <div className="notifications-empty">
            <Bell size={25} />
            <strong>No notifications found</strong>
            <span>Try changing the filters or check again later.</span>
          </div>
        ) : (
          <div className="notifications-list">
            {notifications.map((notification) => (
              <article
                className={`notification-item ${notification.isRead ? "read" : "unread"}`}
                key={notification._id}
              >
                <div className={`notification-type-icon ${notification.type}`}>
                  <TypeIcon type={notification.type} />
                </div>

                <div className="notification-content">
                  <div className="notification-title-row">
                    <strong>{notification.title}</strong>
                    <span className={`notification-read-state ${notification.isRead ? "read" : "unread"}`}>
                      {notification.isRead ? "Read" : "Unread"}
                    </span>
                  </div>
                  <p>{notification.message}</p>
                  <div className="notification-meta">
                    <span>{typeLabels[notification.type]}</span>
                    <span>{formatDate(notification.createdAt)}</span>
                    {notification.entityType && <span>Entity: {notification.entityType.replaceAll("_", " ")}</span>}
                    {notification.entityId && <span className="notification-entity-id">ID: {notification.entityId}</span>}
                  </div>
                </div>

                {!notification.isRead && (
                  <button
                    type="button"
                    className="notifications-button mark-read"
                    onClick={() => markReadMutation.mutate(notification._id)}
                    disabled={markReadMutation.isPending}
                  >
                    Mark as read
                  </button>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="notifications-pagination">
          <span>
            {pagination?.total ?? 0} total notifications · Page {page} of {totalPages}
          </span>
          <div>
            <button
              type="button"
              className="notifications-button secondary"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || notificationsQuery.isFetching}
            >
              Previous
            </button>
            <button
              type="button"
              className="notifications-button secondary"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages || notificationsQuery.isFetching}
            >
              Next
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
