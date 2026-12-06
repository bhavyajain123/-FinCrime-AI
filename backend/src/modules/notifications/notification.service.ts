import Notification, {NotificationType,NotificationEntityType,} from "./Notification.model.js";
import { emitNotificationCreated } from "../../sockets/notification.socket.js";



interface NotificationFilters {page: number;limit: number;isRead?: boolean;type?: NotificationType;}
interface CreateNotificationData {
  recipient: string;
  title: string;
  message: string;
  type: NotificationType;
  entityType?: NotificationEntityType;
  entityId?: string;
}


export const createNotification = async (
  data: CreateNotificationData
) => {
  const notification = await Notification.create(data);

  emitNotificationCreated(
    String(notification.recipient),
    notification.toObject()
  );

  return notification;
};


export const getNotifications = async (
  userId: string,
  filters: NotificationFilters
) => {
  const query: Record<string, unknown> = {
    recipient: userId,
  };

  if (filters.isRead !== undefined) {
    query.isRead = filters.isRead;
  }

  if (filters.type) {
    query.type = filters.type;
  }

  const skip = (filters.page - 1) * filters.limit;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),

    Notification.countDocuments(query),

    Notification.countDocuments({
      recipient: userId,
      isRead: false,
    }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
};


export const getUnreadCount = async (userId: string) => {
  return Notification.countDocuments({
    recipient: userId,
    isRead: false,
  });
};

export const markNotificationAsRead = async (
  notificationId: string,
  userId: string
) => {
  return Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipient: userId,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    },
    {
      new: true,
    }
  );
};

export const markAllNotificationsAsRead = async (
  userId: string
) => {
  const result = await Notification.updateMany(
    {
      recipient: userId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    }
  );

  return {
    modifiedCount: result.modifiedCount,
  };
};