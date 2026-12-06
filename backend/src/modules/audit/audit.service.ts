
import {FilterQuery, Types} from "mongoose";
import AuditLog, {IAuditLog,AuditAction,AuditEntity,} from "./AuditLog.model.js";

import {ApiError} from "../../utils/ApiError.js";
import {CreateAuditLogInput} from "./audit.validation.js";

interface AuditFilters {
  page?: number;
  limit?: number;
  action?: AuditAction;
  entityType?: AuditEntity;
  actor?: string;
  entityId?: string;
  search?: string;
}

interface AuditMetadata {
  ipAddress?: string;
  userAgent?: string;
}

export const createAuditLog = async (
  data: CreateAuditLogInput,
  actorId: string,
  metadata: AuditMetadata = {}
) => {
  if (!Types.ObjectId.isValid(actorId)) {
    throw new ApiError(400, "Invalid user ID");
  }

  if (metadata.ipAddress && metadata.ipAddress.length > 100) {
    throw new ApiError(400, "Invalid IP address");
  }

  if (metadata.userAgent && metadata.userAgent.length > 500) {
    throw new ApiError(400, "User agent is too long");
  }

  return AuditLog.create({
    ...data,
    actor: new Types.ObjectId(actorId),
    entityId: data.entityId
      ? new Types.ObjectId(data.entityId)
      : undefined,
    ipAddress: metadata.ipAddress,
    userAgent: metadata.userAgent,
  });
};


export const getAuditLogs = async (filters: AuditFilters) => {
  const page = Number(filters.page ?? 1);
  const limit = Number(filters.limit ?? 20);

  if (!Number.isInteger(page) || page < 1) {
    throw new ApiError(400, "Page must be a positive integer");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Limit must be between 1 and 100");
  }

  const query: FilterQuery<IAuditLog> = {};

  if (filters.action) {
    query.action = filters.action;
  }

  if (filters.entityType) {
    query.entityType = filters.entityType;
  }

  if (filters.actor) {
    if (!Types.ObjectId.isValid(filters.actor)) {
      throw new ApiError(400, "Invalid actor ID");
    }

    query.actor = new Types.ObjectId(filters.actor);
  }

  if (filters.entityId) {
    if (!Types.ObjectId.isValid(filters.entityId)) {
      throw new ApiError(400, "Invalid entity ID");
    }

    query.entityId = new Types.ObjectId(filters.entityId);
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    query.description = {
      $regex: search,
      $options: "i",
    };
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    AuditLog.countDocuments(query),
  ]);

  return {
    logs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getAuditLogById = async (auditId: string) => {
  if (!Types.ObjectId.isValid(auditId)) {
    throw new ApiError(400, "Invalid audit log ID");
  }

  const log = await AuditLog.findById(auditId)
    .populate("actor", "name email role");

  if (!log) {
    throw new ApiError(404, "Audit log not found");
  }

  return log;
};
