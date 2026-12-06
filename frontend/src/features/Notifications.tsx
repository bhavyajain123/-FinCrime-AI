import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import { useToastStore } from "../store/useToastStore";
import {
  notificationService,
  type NotificationType,
} from "../services/notificationService";

import "./notifications.css";

const PAGE_SIZE = 10;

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
        dateStyle: "medium",
        timeStyle: "short",
      });
};

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const queryClient = useQueryClient();
  const toast = useToastStore((state) => state.show);

  const filters = {
    page,
    limit: PAGE_SIZE,
    ...(readFilter === "all"
      ? {}
      : { isRead: readFilter === "read" }),
    ...(typeFilter === "all"
      ? {}
      : { type: typeFilter as NotificationType }),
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

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["notifications"],
    });

    await queryClient.invalidateQueries({
      queryKey: ["notifications-unread-count"],
    });
  };

  const markReadMutation = useMutation({
    mutationFn: notificationService.markAsRead,
    onSuccess: async () => {
      toast("Notification marked as read");
      await refresh();
    },
    onError: () => toast("Unable to update notification"),
  });

  const markAllMutation = useMutation({
    mutationFn: notificationService.markAllAsRead,
    onSuccess: async (result) => {
      toast(`${result.modifiedCount} notifications marked as read`);
      setPage(1);
      await refresh();
    },
    onError: () => toast("Unable to update notifications"),
  });

  const result = notificationsQuery.data;
  const notifications = result?.notifications ?? [];
  const unreadCount = unreadQuery.data ?? result?.unreadCount ?? 0;
  const totalPages = result?.pagination.totalPages ?? 1;

  return (
    <div className="notifications-page">
      <PageHeader
        title="Notifications"
        subtitle="Review alerts and activity notifications linked to your account."
      />

      <div className="notifications-summary">
        <div className="notifications-card">
          <Bell size={19} />
          <div>
            <span>Unread notifications</span>
            <strong>{unreadQuery.isLoading ? "..." : unreadCount}</strong>
          </div>
        </div>

        <div className="notifications-card">
          <CheckCheck size={19} />
          <div>
            <span>Total notifications</span>
            <strong>{result?.pagination.total ?? 0}</strong>
          </div>
        </div>

        <div className="notifications-card">
          <Bell size={19} />
          <div>
            <span>Current page</span>
            <strong>{page} / {totalPages}</strong>
          </div>
        </div>
      </div>

      <Panel
        title="Notification inbox"
        subtitle="Live notifications for your authenticated account."
      >
        <div className="notifications-toolbar">
          <label>
            Read status
            <select
              value={readFilter}
              onChange={(event) => {
                setReadFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All notifications</option>
              <option value="unread">Unread only</option>
              <option value="read">Read only</option>
            </select>
          </label>

          <label>
            Notification type
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All types</option>
              {Object.entries(typeLabels).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <div className="notifications-actions">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={notificationsQuery.isFetching}
            >
              <RefreshCw size={14} />
              Refresh
            </button>

            <button
              type="button"
              className="primary"
              onClick={() => markAllMutation.mutate()}
              disabled={unreadCount === 0 || markAllMutation.isPending}
            >
              <CheckCheck size={14} />
              {markAllMutation.isPending
                ? "Updating..."
                : "Mark all as read"}
            </button>
          </div>
        </div>

        {notificationsQuery.isLoading ? (
          <div className="notifications-state">
            Loading notifications...
          </div>
        ) : notificationsQuery.isError ? (
          <div className="notifications-state error">
            {notificationsQuery.error instanceof Error
              ? notificationsQuery.error.message
              : "Unable to load notifications"}
          </div>
        ) : notifications.length === 0 ? (
          <div className="notifications-state">
            <Bell size={25} />
            <strong>No notifications found</strong>
            <span>Try changing the filters.</span>
          </div>
        ) : (
          <div className="notifications-list">
            {notifications.map((item) => (
              <article
                className={`notification-item ${
                  item.isRead ? "read" : "unread"
                }`}
                key={item._id}
              >
                <div className="notification-content">
                  <div className="notification-title">
                    <strong>{item.title}</strong>
                    <span>{item.isRead ? "Read" : "Unread"}</span>
                  </div>

                  <p>{item.message}</p>

                  <div className="notification-meta">
                    <span>{typeLabels[item.type]}</span>
                    <span>{formatDate(item.createdAt)}</span>
                    {item.entityType && (
                      <span>
                        {item.entityType.replaceAll("_", " ")}
                      </span>
                    )}
                  </div>
                </div>

                {!item.isRead && (
                  <button
                    type="button"
                    className="mark-read"
                    onClick={() => markReadMutation.mutate(item._id)}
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
            {result?.pagination.total ?? 0} total notifications
          </span>

          <div>
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || notificationsQuery.isFetching}
            >
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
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
