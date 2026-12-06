
import {Request, Response, NextFunction} from "express";
import {
  getAuditLogs as getAuditLogsService,
  getAuditLogById as getAuditLogByIdService,
} from "./audit.service.js";

import {
  AuditAction,
  AuditEntity,
} from "./AuditLog.model.js";


export const getAuditLogs = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await getAuditLogsService({
      page:
        typeof req.query.page === "string"
          ? Number(req.query.page)
          : undefined,

      limit:
        typeof req.query.limit === "string"
          ? Number(req.query.limit)
          : undefined,

      action:
        typeof req.query.action === "string"
          ? req.query.action as AuditAction
          : undefined,

      entityType:
        typeof req.query.entityType === "string"
          ? req.query.entityType as AuditEntity
          : undefined,

      actor:
        typeof req.query.actor === "string"
          ? req.query.actor
          : undefined,

      entityId:
        typeof req.query.entityId === "string"
          ? req.query.entityId
          : undefined,

      search:
        typeof req.query.search === "string"
          ? req.query.search
          : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Audit logs fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


export const getAuditLogById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const auditId = req.params.auditId;

    if (typeof auditId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid audit log ID",
      });
    }

    const log = await getAuditLogByIdService(auditId);

    return res.status(200).json({
      success: true,
      message: "Audit log fetched successfully",
      data: log,
    });
  } catch (error) {
    next(error);
  }
};
