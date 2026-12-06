import type {Request, RequestHandler} from "express";
import mongoose from "mongoose";

import {
  createCaseFromAssessment,
  getCases as getCasesService,
  getCaseById as getCaseByIdService,
  assignCase as assignCaseService,
  updateCaseStatus as updateCaseStatusService,
  addCaseNote as addCaseNoteService,
  addCaseEvidence as addCaseEvidenceService,
  addEvidenceFile as addEvidenceFileService,
getEvidenceFile as getEvidenceFileService
} from "./case.service.js";

import InvestigationCase, {
  type CaseStatus,
  type EvidenceType,
} from "./Case.model.js";

import User from "../users/User.model.js";

import {
  createNotification,
} from "../notifications/notification.service.js";
import {ApiError} from "../../utils/ApiError.js";

type ActorRole = "admin" | "analyst" | "investigator";

type AuthenticatedRequest = Request & {
  user?: { userId?: string; id?: string;_id?: string;role?: string;
  };
};

const getActor = (req: Request) => {
  const user = (req as AuthenticatedRequest).user;

  const idValue = user?.userId ?? user?.id ?? user?._id;
  const id = idValue ? String(idValue) : "";
  const role = user?.role;

  if (!id || !mongoose.isValidObjectId(id)) {
    throw new ApiError(401, "Authentication user ID not found");
  }

  if (
    role !== "admin" &&
    role !== "analyst" &&
    role !== "investigator"
  ) {
    throw new ApiError(403, "Invalid user role");
  }

  return { id, role: role as ActorRole };
};
const sendCaseNotification = async (
  recipient: string,
  caseId: string,
  caseNumber: string,
  title: string,
  message: string
) => {
  try {
    await createNotification({
      recipient,
      title,
      message,
      type: "case",
      entityType: "case",
      entityId: caseId,
    });
  } catch (error) {
    console.error("Case notification failed:", error);
  }
};

const notifyCaseTeam = async (
  caseId: string,
  caseNumber: string,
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
        sendCaseNotification(
          String(user._id),
          caseId,
          caseNumber,
          "New investigation case",
          `A new investigation case ${caseNumber} has been created.`
        )
      )
    );
  } catch (error) {
    console.error("Case team notification failed:", error);
  }
};

export const createCase: RequestHandler = async (req, res) => {
  const actor = getActor(req);

  const body = req.body as {
    assessmentId?: unknown;
    summary?: unknown;
  };

  if (typeof body.assessmentId !== "string") {
    throw new ApiError(400, "Assessment ID is required");
  }

  if (
    body.summary !== undefined &&
    typeof body.summary !== "string"
  ) {
    throw new ApiError(400, "Summary must be a string");
  }

  const result = await createCaseFromAssessment(
    body.assessmentId,
    actor.id,
    body.summary as string | undefined
  );

  const caseRecord = await InvestigationCase.findOne({
    assessment: body.assessmentId,
  })
    .select("_id caseNumber")
    .lean();

  if (caseRecord) {
    await notifyCaseTeam(
      String(caseRecord._id),
      caseRecord.caseNumber,
      actor.id
    );
  }

  res.status(201).json({
    success: true,
    message: "Investigation case created successfully",
    data: result,
  });
};
export const getCases: RequestHandler = async (req, res) => {
  const actor = getActor(req);

  const result = await getCasesService({
    status: req.query.status,
    priority: req.query.priority,
    assignedTo:
      actor.role === "investigator"
        ? actor.id
        : req.query.assignedTo,
    page: req.query.page,
    limit: req.query.limit
  });

  res.status(200).json({
    success: true,
    message: "Investigation cases fetched successfully",
    data: result
  });
};

export const getCaseById: RequestHandler = async (req, res) => {
  const actor = getActor(req);
  const caseId = req.params.caseId;

  if (typeof caseId !== "string") {
    throw new ApiError(400, "Invalid case ID");
  }

  const result = await getCaseByIdService(
    caseId,
    actor.id,
    actor.role
  );

  res.status(200).json({
    success: true,
    message: "Investigation case fetched successfully",
    data: result
  });
};
export const assignCase: RequestHandler = async (req, res) => {
  const actor = getActor(req);
  const caseId = req.params.caseId;
  const body = req.body as { assignedTo?: unknown };

  if (typeof caseId !== "string") {
    throw new ApiError(400, "Invalid case ID");
  }

  if (typeof body.assignedTo !== "string") {
    throw new ApiError(400, "Investigator ID is required");
  }

  const result = await assignCaseService(
    caseId,
    body.assignedTo,
    actor.id
  );

  const caseRecord = await InvestigationCase.findById(caseId)
    .select("caseNumber")
    .lean();

  if (caseRecord) {
    await sendCaseNotification(
      body.assignedTo,
      caseId,
      caseRecord.caseNumber,
      "Investigation case assigned to you",
      `Investigation case ${caseRecord.caseNumber} has been assigned to you.`
    );
  }

  res.status(200).json({
    success: true,
    message: "Case assigned successfully",
    data: result,
  });
};

export const updateCaseStatus: RequestHandler = async (req, res) => {
  const actor = getActor(req);
  const caseId = req.params.caseId;

  const body = req.body as {
    status?: unknown;
    note?: unknown;
  };

  if (typeof caseId !== "string") {
    throw new ApiError(400, "Invalid case ID");
  }

  if (typeof body.status !== "string") {
    throw new ApiError(400, "Case status is required");
  }

  if (body.note !== undefined && typeof body.note !== "string") {
    throw new ApiError(400, "Status note must be a string");
  }

  const result = await updateCaseStatusService(
    caseId,
    body.status as CaseStatus,
    actor.id,
    actor.role,
    body.note as string | undefined
  );

  const caseRecord = await InvestigationCase.findById(caseId)
    .select("caseNumber assignedTo createdBy")
    .lean();

  if (caseRecord) {
    const recipients = new Set<string>();

    if (caseRecord.assignedTo) {
      recipients.add(String(caseRecord.assignedTo));
    }

    if (caseRecord.createdBy) {
      recipients.add(String(caseRecord.createdBy));
    }

    await Promise.all(
      Array.from(recipients)
        .filter((recipient) => recipient !== actor.id)
        .map((recipient) =>
          sendCaseNotification(
            recipient,
            caseId,
            caseRecord.caseNumber,
            "Investigation case status updated",
            `Case ${caseRecord.caseNumber} status changed to ${body.status}.`
          )
        )
    );
  }

  res.status(200).json({
    success: true,
    message: "Case status updated successfully",
    data: result,
  });
};

export const addCaseNote: RequestHandler = async (req, res) => {
  const actor = getActor(req);
  const caseId = req.params.caseId;
  const body = req.body as { message?: unknown };

  if (typeof caseId !== "string") {
    throw new ApiError(400, "Invalid case ID");
  }

  if (typeof body.message !== "string") {
    throw new ApiError(400, "Note message is required");
  }

  const result = await addCaseNoteService(
    caseId,
    body.message,
    actor.id,
    actor.role
  );

  res.status(201).json({
    success: true,
    message: "Investigation note added successfully",
    data: result
  });
};

export const addCaseEvidence: RequestHandler = async (req, res) => {
  const actor = getActor(req);
  const caseId = req.params.caseId;

  const body = req.body as {
    title?: unknown;
    evidenceType?: unknown;
    description?: unknown;
    referenceUrl?: unknown;
  };

  if (typeof caseId !== "string") {
    throw new ApiError(400, "Invalid case ID");
  }

  if (
    typeof body.title !== "string" ||
    typeof body.evidenceType !== "string"
  ) {
    throw new ApiError(400, "Evidence title and type are required");
  }

  if (
    body.description !== undefined &&
    typeof body.description !== "string"
  ) {
    throw new ApiError(400, "Evidence description must be a string");
  }

  if (
    body.referenceUrl !== undefined &&
    typeof body.referenceUrl !== "string"
  ) {
    throw new ApiError(400, "Evidence URL must be a string");
  }

  const result = await addCaseEvidenceService(
    caseId,
    {
      title: body.title,
      evidenceType: body.evidenceType as EvidenceType,
      description: body.description as string | undefined,
      referenceUrl: body.referenceUrl as string | undefined
    },
    actor.id,
    actor.role
  );

  res.status(201).json({
    success: true,
    message: "Case evidence added successfully",
    data: result
  });
};

export const uploadCaseEvidence: RequestHandler = async (req, res) => {
  const actor = getActor(req);
  const caseId = req.params.caseId;

  if (typeof caseId !== "string") {
    throw new ApiError(400, "Invalid case ID");
  }

  if (!req.file) {
    throw new ApiError(400, "Evidence file is required");
  }

  const result = await addEvidenceFileService(
    caseId,
    req.file,
    actor.id,
    actor.role,
    req.body?.title,
    req.body?.description
  );

  res.status(201).json({
    success: true,
    message: "Evidence file uploaded successfully",
    data: result
  });
};

export const downloadCaseEvidence: RequestHandler = async (
  req,
  res,
  next
) => {
  const actor = getActor(req);
  const { caseId, evidenceId } = req.params;

  if (typeof caseId !== "string" || typeof evidenceId !== "string") {
    throw new ApiError(400, "Invalid case or evidence ID");
  }

  const file = await getEvidenceFileService(
    caseId,
    evidenceId,
    actor.id,
    actor.role
  );

  res.download(file.filePath, file.originalName, (error) => {
    if (error && !res.headersSent) {
      next(error);
    }
  });
};