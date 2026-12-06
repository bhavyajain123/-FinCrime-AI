import { api } from "./api";

export type NotificationType =
  | "fraud"
  | "alert"
  | "aml"
  | "case"
  | "transaction"
  | "system";

export interface NotificationRecord {
  _id: string;
  title: string;
  message: string;
  type: NotificationType;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface NotificationFilters {
  page?: number;
  limit?: number;
  isRead?: boolean;
  type?: NotificationType;
}

export interface NotificationListResult {
  notifications: NotificationRecord[];
  unreadCount: number;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const notificationService = {
  list: async (filters: NotificationFilters = {}): Promise<NotificationListResult> => {
    const response = await api.get("/notifications", { params: filters });
    return response.data.data as NotificationListResult;
  },

  getUnreadCount: async (): Promise<number> => {
    const response = await api.get("/notifications/unread-count");
    return response.data.data.unreadCount as number;
  },

  markAsRead: async (notificationId: string): Promise<NotificationRecord> => {
    const response = await api.patch(`/notifications/${notificationId}/read`);
    return response.data.data as NotificationRecord;
  },

  markAllAsRead: async (): Promise<{ modifiedCount: number }> => {
    const response = await api.patch("/notifications/read-all");
    return response.data.data as { modifiedCount: number };
  },
};
