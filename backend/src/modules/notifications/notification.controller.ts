import {Request, Response, NextFunction} from "express";

import { notificationParamsSchema, notificationListSchema,} from "./notification.validation.js";

import {
  getNotifications as getNotificationsService,
  getUnreadCount as getUnreadCountService,
  markNotificationAsRead as markNotificationAsReadService,
  markAllNotificationsAsRead as markAllNotificationsAsReadService,
} from "./notification.service.js";

export const getNotifications = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = notificationListSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid notification filters",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const notifications = await getNotificationsService(
      req.user!.id,
      parsed.data
    );

    res.status(200).json({
      success: true,
      message: "Notifications fetched successfully",
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};


export const getUnreadCount = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const count = await getUnreadCountService(req.user!.id);

    res.status(200).json({
      success: true,
      message: "Unread notification count fetched successfully",
      data: {
        unreadCount: count,
      },
    });
  } catch (error) {
    next(error);
  }
};


export const markAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = notificationParamsSchema.safeParse(req.params);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid notification ID",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const notification = await markNotificationAsReadService(
      parsed.data.notificationId,
      req.user!.id
    );

    if (!notification) {
      res.status(404).json({
        success: false,
        message: "Notification not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: notification,
    });
  } catch (error) {
    next(error);
  }
};


export const markAllAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await markAllNotificationsAsReadService(
      req.user!.id
    );

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};