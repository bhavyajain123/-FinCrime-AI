
import {Request, Response, NextFunction} from "express";
import {
  createAlert as createAlertService,
  getAlerts as getAlertsService,
  getAlertById as getAlertByIdService,
  assignAlert as assignAlertService,
  updateAlertStatus as updateAlertStatusService,
} from "./alert.service.js";

import Alert, {
  AlertCategory,
  AlertSeverity,
  AlertStatus,
} from "./Alert.model.js";
import User from "../users/User.model.js";

import {
  createNotification,
} from "../notifications/notification.service.js";

import {
  emitAlertCreated,
  emitAlertAssigned,
  emitAlertStatusUpdated,
} from "../../sockets/alert.socket.js";


const sendAlertNotification = async (
  recipient: string,
  alertId: string,
  title: string,
  message: string
) => {
  try {
    await createNotification({
      recipient,
      title,
      message,
      type: "alert",
      entityType: "alert",
      entityId: alertId,
    });
  } catch (error) {
    console.error("Alert notification failed:", error);
  }
};

const notifyAlertTeam = async (
  alertId: string,
  actorId: string
) => {
  try {
    const users = await User.find({
      role: { $in: ["admin", "analyst"] },
      isActive: true,
      _id: { $ne: actorId },
    })
      .select("_id")
      .lean();

    await Promise.all(
      users.map((user) =>
        sendAlertNotification(
          String(user._id),
          alertId,
          "New alert created",
          `A new alert (${alertId}) has been created.`
        )
      )
    );
  } catch (error) {
    console.error("Alert team notification failed:", error);
  }
};

export const createAlert = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const alert = await createAlertService(req.body, userId);

    await notifyAlertTeam(String(alert._id), userId);
emitAlertCreated({
  alertId: String(alert._id),
  alertNumber: alert.alertNumber,
  title: alert.title,
  severity: alert.severity,
  category: alert.category,
  status: alert.status,
});
    return res.status(201).json({
      success: true,
      message: "Alert created successfully",
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};

 
export const getAlerts = async(req: Request,res: Response,next: NextFunction) => {
  try {
    const result = await getAlertsService({
      page:
        typeof req.query.page === "string"
          ? Number(req.query.page)
          : undefined,

      limit:
        typeof req.query.limit === "string"
          ? Number(req.query.limit)
          : undefined,

      status:
        typeof req.query.status === "string"
          ? req.query.status as AlertStatus
          : undefined,

      severity:
        typeof req.query.severity === "string"
          ? req.query.severity as AlertSeverity
          : undefined,

      category:
        typeof req.query.category === "string"
          ? req.query.category as AlertCategory
          : undefined,

      assignedTo:
        typeof req.query.assignedTo === "string"
          ? req.query.assignedTo
          : undefined,

      search:
        typeof req.query.search === "string"
          ? req.query.search
          : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Alerts fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


export const getAlertById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const alertId = req.params.alertId;

    if (typeof alertId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid alert ID",
      });
    }

    const alert = await getAlertByIdService(alertId);

    return res.status(200).json({
      success: true,
      message: "Alert fetched successfully",
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};


export const assignAlert = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const alertId = req.params.alertId;
    const assignedTo = req.body.assignedTo;

    if (
      typeof alertId !== "string" ||
      typeof assignedTo !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid alert ID and assigned user ID are required",
      });
    }

    const alert = await assignAlertService(alertId, assignedTo);

    await sendAlertNotification(
      assignedTo,
      alertId,
      "Alert assigned to you",
      `Alert ${alertId} has been assigned to you.`
    );
    emitAlertAssigned({
  alertId,
  assignedTo,
});

    return res.status(200).json({
      success: true,
      message: "Alert assigned successfully",
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};


export const updateAlertStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const alertId = req.params.alertId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (typeof alertId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid alert ID",
      });
    }

    const alert = await updateAlertStatusService(
      alertId,
      req.body,
      userId
    );
    

    const currentAlert = await Alert.findById(alertId)
      .select("assignedTo")
      .lean();

    const assignedTo = currentAlert?.assignedTo
      ? String(currentAlert.assignedTo)
      : "";

    if (assignedTo && assignedTo !== userId) {
      await sendAlertNotification(
        assignedTo,
        alertId,
        "Alert status updated",
        `Alert ${alertId} status has been changed to ${req.body.status}.`
      );
    }
    emitAlertStatusUpdated({
  alertId,
  status: String(req.body.status),
  assignedTo,
  updatedBy: userId,
});

    return res.status(200).json({
      success: true,
      message: "Alert status updated successfully",
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};
