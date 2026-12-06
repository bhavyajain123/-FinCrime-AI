
import { FilterQuery, Types } from "mongoose";
import Alert, {
  IAlert,
  AlertStatus,
  AlertCategory,
  AlertSeverity,
  AlertSourceType,
} from "./Alert.model.js";
import User from "../users/User.model.js";
import {
  CreateAlertInput,
  UpdateAlertStatusInput,
} from "./alert.validation.js";

const fail = (statusCode: number, message: string): never => {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  throw error;
};

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getPopulatedAlert = (alertId: string | Types.ObjectId) =>
  Alert.findById(alertId)
    .populate("assignedTo", "name email role")
    .populate("createdBy", "name email role")
    .populate("resolvedBy", "name email role");

interface AlertFilters {
  page?: number;
  limit?: number;
  status?: AlertStatus;
  severity?: AlertSeverity;
  category?: AlertCategory;
  assignedTo?: string;
  search?: string;
}


export const createAlert = async (
  data: CreateAlertInput,
  createdBy: string
) => {
  if (!Types.ObjectId.isValid(createdBy)) {
    fail(400, "Invalid user ID");
  }

  const requiredSourceTypes: AlertSourceType[] = [
    "transaction",
    "customer",
    "account",
    "case",
  ];

  if (
    data.sourceType &&
    requiredSourceTypes.includes(data.sourceType) &&
    !data.sourceId
  ) {
    fail(400, "Source ID is required for this alert type");
  }

  if (data.sourceId && !data.sourceType) {
    fail(400, "Source type is required when source ID is provided");
  }

  const { sourceId, ...alertData } = data;

  const alertNumber = `ALT-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;

  return Alert.create({
    ...alertData,
    ...(sourceId ? { sourceId: new Types.ObjectId(sourceId) } : {}),
    alertNumber,
    createdBy: new Types.ObjectId(createdBy),
  });
};


export const getAlerts = async (filters: AlertFilters) => {
  const page = Number(filters.page ?? 1);
  const limit = Number(filters.limit ?? 20);

  if (!Number.isInteger(page) || page < 1) {
    fail(400, "Page must be a positive integer");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    fail(400, "Limit must be between 1 and 100");
  }

  const query: FilterQuery<IAlert> = {};

  if (filters.status) query.status = filters.status;
  if (filters.severity) query.severity = filters.severity;
  if (filters.category) query.category = filters.category;

  if (filters.assignedTo) {
    if (!Types.ObjectId.isValid(filters.assignedTo)) {
      fail(400, "Invalid assigned user ID");
    }

    query.assignedTo = new Types.ObjectId(filters.assignedTo);
  }

  if (filters.search?.trim()) {
    const search = escapeRegex(filters.search.trim());

    query.$or = [
      { alertNumber: { $regex: search, $options: "i" } },
      { title: { $regex: search, $options: "i" } },
      { message: { $regex: search, $options: "i" } },
    ];
  }

  const [alerts, total] = await Promise.all([
    Alert.find(query)
      .populate("assignedTo", "name email role")
      .populate("createdBy", "name email role")
      .populate("resolvedBy", "name email role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Alert.countDocuments(query),
  ]);

  return {
    alerts,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};


export const getAlertById = async (alertId: string) => {
  if (!Types.ObjectId.isValid(alertId)) {
    fail(400, "Invalid alert ID");
  }

  const alert = await getPopulatedAlert(alertId);

  if (!alert) {
    fail(404, "Alert not found");
  }

  return alert;
};


export const assignAlert = async (
  alertId: string,
  assignedTo: string
) => {
  if (
    !Types.ObjectId.isValid(alertId) ||
    !Types.ObjectId.isValid(assignedTo)
  ) {
    return fail(400, "Invalid alert or user ID");
  }

  const [alert, user] = await Promise.all([
    Alert.findById(alertId),
    User.findOne({
      _id: assignedTo,
      isActive: true,
      role: { $in: ["analyst", "investigator"] },
    }),
  ]);

  if (!alert) {
    return fail(404, "Alert not found");
  }

  if (!user) {
    return fail(404, "Active analyst or investigator not found");
  }

  if (alert.status === "resolved" || alert.status === "false_positive") {
    return fail(400, "Cannot assign a closed alert");
  }

  alert.assignedTo = user._id;
  await alert.save();

  return getPopulatedAlert(alertId);
};


const allowedTransitions: Record<AlertStatus, AlertStatus[]> = {
  open: ["acknowledged", "investigating"],
  acknowledged: ["investigating", "resolved", "false_positive"],
  investigating: ["resolved", "false_positive"],
  resolved: [],
  false_positive: [],
};

export const updateAlertStatus = async (
  alertId: string,
  data: UpdateAlertStatusInput,
  updatedBy: string
) => {
  if (
    !Types.ObjectId.isValid(alertId) ||
    !Types.ObjectId.isValid(updatedBy)
  ) {
    return fail(400, "Invalid alert or user ID");
  }

  const alert = await Alert.findById(alertId);

  if (!alert) {
    return fail(404, "Alert not found");
  }

  if (alert.status === data.status) {
    return getPopulatedAlert(alertId);
  }

  if (!allowedTransitions[alert.status].includes(data.status)) {
    return fail(
      400,
      `Cannot change alert status from ${alert.status} to ${data.status}`
    );
  }

  if (data.status === "resolved" || data.status === "false_positive") {
    const resolutionNote = data.resolutionNote?.trim();

    if (!resolutionNote) {
      return fail(400, "Resolution note is required");
    }

    alert.resolutionNote = resolutionNote;
    alert.resolvedAt = new Date();
    alert.resolvedBy = new Types.ObjectId(updatedBy);
  }

  alert.status = data.status;

  await alert.save();

  return getPopulatedAlert(alertId);
};
