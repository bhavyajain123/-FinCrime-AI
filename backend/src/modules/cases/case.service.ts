import mongoose from "mongoose";
import {randomBytes} from "node:crypto";
import path from "node:path";
import {access, readFile, unlink} from "node:fs/promises";
import type {Express} from "express";

import {evidenceDir} from "../../middleware/evidence-upload.middleware.js";

import InvestigationCase,{
  type CaseStatus,
  type CasePriority,
  type EvidenceType,
  type IInvestigationCase
} from "./Case.model.js";

import FraudAssessment from "../fraud/FraudAssessment.model.js";
import Transaction from "../transactions/Transaction.model.js";
import User from "../users/User.model.js";
import { ApiError } from "../../utils/ApiError.js";

type ActorRole = "admin" | "analyst" | "investigator";

type CaseFilters = {
  status?: unknown;
  priority?: unknown;
  assignedTo?: unknown;
  page?: unknown;
  limit?: unknown;
};

const casePopulate = [
  {
    path: "assessment",
    select: "riskScore riskLevel recommendation factors"
  },
  {
    path: "transaction",
    select: "transactionReference type amountMinor currency sourceAccount destinationAccount createdAt"
  },
  {
    path: "assignedTo",
    select: "name email role"
  },
  {
    path: "createdBy",
    select: "name email role"
  },
  {
    path: "notes.author",
    select: "name email"
  },
  {
    path: "evidence.uploadedBy",
    select: "name email"
  },
  {
    path: "statusHistory.changedBy",
    select: "name email"
  },
  {
    path: "auditTrail.performedBy",
    select: "name email"
  }
];

const makeCaseNumber = () =>
  `CASE-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

const validateId = (id: string, label: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
};

const checkInvestigatorAccess = (
  record: IInvestigationCase & mongoose.Document,
  actorId: string,
  actorRole: ActorRole
) => {
  if (
    actorRole === "investigator" &&
    String(record.assignedTo) !== actorId
  ) {
    throw new ApiError(403, "You are not assigned to this case");
  }
};

export const createCaseFromAssessment = async (
  assessmentId: string,
  createdBy: string,
  summary?: string
) => {
  validateId(assessmentId, "assessment ID");
  validateId(createdBy, "user ID");

  const assessment = await FraudAssessment.findById(assessmentId);

  if (!assessment) {
    throw new ApiError(404, "Fraud assessment not found");
  }

  const riskLevel = assessment.riskLevel as CasePriority;

  if (riskLevel !== "high" && riskLevel !== "critical") {
    throw new ApiError(
      400,
      "Cases can only be created for high or critical risk assessments"
    );
  }

  const existingCase = await InvestigationCase.findOne({
    assessment: assessment._id
  });

  if (existingCase) {
    throw new ApiError(409, "A case already exists for this assessment");
  }

  const transaction = await Transaction.findById(assessment.transaction);

  if (!transaction) {
    throw new ApiError(404, "Related transaction not found");
  }

  const actorObjectId = new mongoose.Types.ObjectId(createdBy);

  const newCase = await InvestigationCase.create({
    caseNumber: makeCaseNumber(),
    assessment: assessment._id,
    transaction: transaction._id,
    status: "open",
    priority: riskLevel,
    riskLevel,
    riskScore: assessment.riskScore,
    summary:
      summary?.trim() ||
      `Investigate ${riskLevel} risk transaction ${transaction.transactionReference}.`,
    createdBy: actorObjectId,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: "open",
        changedBy: actorObjectId,
        note: "Case created from fraud assessment"
      }
    ],
    auditTrail: [
      {
        action: "case_created",
        performedBy: actorObjectId,
        details: `Case created from ${riskLevel} risk assessment`
      }
    ]
  });

  await newCase.populate(casePopulate);
  return newCase;
};

export const getCases = async (
  filters: CaseFilters
) => {
  const pageValue = Number(filters.page ?? 1);
  const limitValue = Number(filters.limit ?? 10);

  const page =
    Number.isInteger(pageValue) && pageValue > 0
      ? pageValue
      : 1;

  const limit =
    Number.isInteger(limitValue) && limitValue > 0
      ? Math.min(limitValue, 100)
      : 10;

  const query: Record<string, unknown> = {};

  const validStatuses: CaseStatus[] = [
    "open",
    "under_review",
    "resolved",
    "closed"
  ];

  const validPriorities: CasePriority[] = ["high", "critical"];

  if (filters.status !== undefined && filters.status !== "") {
    if (
      typeof filters.status !== "string" ||
      !validStatuses.includes(filters.status as CaseStatus)
    ) {
      throw new ApiError(400, "Invalid case status");
    }

    query.status = filters.status;
  }

  if (filters.priority !== undefined && filters.priority !== "") {
    if (
      typeof filters.priority !== "string" ||
      !validPriorities.includes(filters.priority as CasePriority)
    ) {
      throw new ApiError(400, "Invalid case priority");
    }

    query.priority = filters.priority;
  }

  if (filters.assignedTo !== undefined && filters.assignedTo !== "") {
    if (
      typeof filters.assignedTo !== "string" ||
      !mongoose.isValidObjectId(filters.assignedTo)
    ) {
      throw new ApiError(400, "Invalid assigned user ID");
    }

    query.assignedTo = filters.assignedTo;
  }

  const skip = (page - 1) * limit;

  const [cases, total] = await Promise.all([
    InvestigationCase.find(query)
      .populate(casePopulate)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),

    InvestigationCase.countDocuments(query)
  ]);

  return {
    cases,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getCaseById = async (
  caseId: string,
  actorId: string,
  actorRole: ActorRole
) => {
  validateId(caseId, "case ID");

  const caseRecord = await InvestigationCase.findById(caseId);

  if (!caseRecord) {
    throw new ApiError(404, "Investigation case not found");
  }

  checkInvestigatorAccess(caseRecord, actorId, actorRole);

  await caseRecord.populate(casePopulate);
  return caseRecord;
};

export const assignCase = async (
  caseId: string,
  assignedTo: string,
  actorId: string
) => {
  validateId(caseId, "case ID");
  validateId(assignedTo, "investigator ID");
  validateId(actorId, "user ID");

  const caseRecord = await InvestigationCase.findById(caseId);

  if (!caseRecord) {
    throw new ApiError(404, "Investigation case not found");
  }

  if (caseRecord.status === "closed" || caseRecord.status === "resolved") {
    throw new ApiError(400, "Cannot assign a resolved or closed case");
  }

  const investigator = await User.findById(assignedTo);

  if (!investigator) {
    throw new ApiError(404, "Investigator not found");
  }

  if (investigator.get("role") !== "investigator") {
    throw new ApiError(400, "Selected user is not an investigator");
  }

  caseRecord.assignedTo = investigator._id;

  caseRecord.auditTrail.push({
    action: "assigned",
    performedBy: new mongoose.Types.ObjectId(actorId),
    details: `Case assigned to investigator ${assignedTo}`,
    createdAt: new Date()
  });

  await caseRecord.save();
  await caseRecord.populate(casePopulate);

  return caseRecord;
};

const statusTransitions: Record<CaseStatus, CaseStatus[]> = {
  open: ["under_review"],
  under_review: ["open", "resolved"],
  resolved: ["under_review", "closed"],
  closed: []
};

export const updateCaseStatus = async (
  caseId: string,
  nextStatus: CaseStatus,
  actorId: string,
  actorRole: ActorRole,
  note?: string
) => {
  validateId(caseId, "case ID");
  validateId(actorId, "user ID");

  const validStatuses: CaseStatus[] = [
    "open",
    "under_review",
    "resolved",
    "closed"
  ];

  if (!validStatuses.includes(nextStatus)) {
    throw new ApiError(400, "Invalid case status");
  }

  const caseRecord = await InvestigationCase.findById(caseId);

  if (!caseRecord) {
    throw new ApiError(404, "Investigation case not found");
  }

  checkInvestigatorAccess(caseRecord, actorId, actorRole);

  const previousStatus = caseRecord.status;

  if (previousStatus === nextStatus) {
    return caseRecord;
  }

  if (!statusTransitions[previousStatus].includes(nextStatus)) {
    throw new ApiError(
      400,
      `Cannot change case status from ${previousStatus} to ${nextStatus}`
    );
  }

  caseRecord.status = nextStatus;

  caseRecord.statusHistory.push({
    fromStatus: previousStatus,
    toStatus: nextStatus,
    changedBy: new mongoose.Types.ObjectId(actorId),
    note: note?.trim(),
    changedAt: new Date()
  });

  caseRecord.auditTrail.push({
    action: "status_changed",
    performedBy: new mongoose.Types.ObjectId(actorId),
    details: `Status changed from ${previousStatus} to ${nextStatus}`,
    createdAt: new Date()
  });

  await caseRecord.save();
  await caseRecord.populate(casePopulate);

  return caseRecord;
};

export const addCaseNote = async (
  caseId: string,
  message: string,
  actorId: string,
  actorRole: ActorRole
) => {
  validateId(caseId, "case ID");
  validateId(actorId, "user ID");

  if (typeof message !== "string" || !message.trim()) {
    throw new ApiError(400, "Note message is required");
  }

  if (message.trim().length > 2000) {
    throw new ApiError(400, "Note cannot exceed 2000 characters");
  }

  const caseRecord = await InvestigationCase.findById(caseId);

  if (!caseRecord) {
    throw new ApiError(404, "Investigation case not found");
  }

  checkInvestigatorAccess(caseRecord, actorId, actorRole);

  if (caseRecord.status === "closed") {
    throw new ApiError(400, "Cannot add notes to a closed case");
  }

  const actorObjectId = new mongoose.Types.ObjectId(actorId);

  caseRecord.notes.push({
    author: actorObjectId,
    message: message.trim(),
    createdAt: new Date()
  });

  caseRecord.auditTrail.push({
    action: "note_added",
    performedBy: actorObjectId,
    details: "Investigation note added",
    createdAt: new Date()
  });

  await caseRecord.save();
  await caseRecord.populate(casePopulate);

  return caseRecord;
};

export const addCaseEvidence = async (
  caseId: string,
  data: {
    title: string;
    evidenceType: EvidenceType;
    description?: string;
    referenceUrl?: string;
  },
  actorId: string,
  actorRole: ActorRole
) => {
  validateId(caseId, "case ID");
  validateId(actorId, "user ID");

  if (!data.title?.trim()) {
    throw new ApiError(400, "Evidence title is required");
  }

  const validTypes: EvidenceType[] = [
    "document",
    "screenshot",
    "statement",
    "other"
  ];

  if (!validTypes.includes(data.evidenceType)) {
    throw new ApiError(400, "Invalid evidence type");
  }

  if (data.referenceUrl) {
    try {
      const url = new URL(data.referenceUrl);

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Invalid protocol");
      }
    } catch {
      throw new ApiError(400, "Evidence URL must be a valid HTTP or HTTPS URL");
    }
  }

  const caseRecord = await InvestigationCase.findById(caseId);

  if (!caseRecord) {
    throw new ApiError(404, "Investigation case not found");
  }

  checkInvestigatorAccess(caseRecord, actorId, actorRole);

  if (caseRecord.status === "closed") {
    throw new ApiError(400, "Cannot add evidence to a closed case");
  }

  const actorObjectId = new mongoose.Types.ObjectId(actorId);

  caseRecord.evidence.push({
    uploadedBy: actorObjectId,
    title: data.title.trim(),
    evidenceType: data.evidenceType,
    description: data.description?.trim(),
    referenceUrl: data.referenceUrl?.trim(),
    createdAt: new Date()
  });

  caseRecord.auditTrail.push({
    action: "evidence_added",
    performedBy: actorObjectId,
    details: `Evidence added: ${data.title.trim()}`,
    createdAt: new Date()
  });

  await caseRecord.save();
  await caseRecord.populate(casePopulate);

  return caseRecord;
};

export const addEvidenceFile = async (
  caseId: string,
  file: Express.Multer.File,
  actorId: string,
  actorRole: ActorRole,
  title?: unknown,
  description?: unknown
) => {
  let saved = false;

  try {
    validateId(caseId, "case ID");
    validateId(actorId, "user ID");

    if (title !== undefined && typeof title !== "string") {
      throw new ApiError(400, "Evidence title must be a string");
    }

    if (description !== undefined && typeof description !== "string") {
      throw new ApiError(400, "Evidence description must be a string");
    }

    if (typeof title === "string" && title.trim().length > 150) {
      throw new ApiError(400, "Evidence title cannot exceed 150 characters");
    }

    if (
      typeof description === "string" &&
      description.trim().length > 1000
    ) {
      throw new ApiError(400, "Description cannot exceed 1000 characters");
    }

    const caseRecord = await InvestigationCase.findById(caseId);

    if (!caseRecord) {
      throw new ApiError(404, "Investigation case not found");
    }

    checkInvestigatorAccess(caseRecord, actorId, actorRole);

    if (caseRecord.status === "closed") {
      throw new ApiError(400, "Cannot add evidence to a closed case");
    }

    const extension = path.extname(file.originalname).toLowerCase();
    const content = await readFile(file.path);

    const validContent =
      (extension === ".pdf" &&
        content.subarray(0, 5).toString() === "%PDF-") ||
      (extension === ".png" &&
        content.subarray(0, 8).equals(
          Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
        )) ||
      ((extension === ".jpg" || extension === ".jpeg") &&
        content[0] === 0xff &&
        content[1] === 0xd8 &&
        content[2] === 0xff) ||
      (extension === ".csv" &&
        content.length > 0 &&
        !content.includes(0));

    if (!validContent) {
      throw new ApiError(400, "File content does not match its file type");
    }

    const originalName = path
      .basename(file.originalname)
      .replace(/[^\w.-]/g, "_")
      .slice(0, 180);

    const evidenceType: EvidenceType =
      [".jpg", ".jpeg", ".png"].includes(extension)
        ? "screenshot"
        : "document";

    const actorObjectId = new mongoose.Types.ObjectId(actorId);

    caseRecord.evidence.push({
      uploadedBy: actorObjectId,
      title:
        typeof title === "string" && title.trim()
          ? title.trim()
          : originalName,
      evidenceType,
      description:
        typeof description === "string" ? description.trim() : undefined,
      originalName,
      fileName: file.filename,
      mimeType: file.mimetype,
      fileSize: file.size,
      createdAt: new Date()
    });

    caseRecord.auditTrail.push({
      action: "evidence_added",
      performedBy: actorObjectId,
      details: `Evidence uploaded: ${originalName}`,
      createdAt: new Date()
    });

    await caseRecord.save();
    saved = true;

    await caseRecord.populate(casePopulate);

    return caseRecord;
  } finally {
    if (!saved) {
      await unlink(file.path).catch(() => {});
    }
  }
};

export const getEvidenceFile = async (
  caseId: string,
  evidenceId: string,
  actorId: string,
  actorRole: ActorRole
) => {
  validateId(caseId, "case ID");
  validateId(evidenceId, "evidence ID");

  const caseRecord = await InvestigationCase.findById(caseId);

  if (!caseRecord) {
    throw new ApiError(404, "Investigation case not found");
  }

  checkInvestigatorAccess(caseRecord, actorId, actorRole);

  const evidence = caseRecord.evidence.find(
    (item) =>
      String(
        (item as unknown as { _id?: mongoose.Types.ObjectId })._id
      ) === evidenceId
  );

  if (!evidence?.fileName) {
    throw new ApiError(404, "Evidence file not found");
  }

  if (path.basename(evidence.fileName) !== evidence.fileName) {
    throw new ApiError(400, "Invalid evidence file");
  }

  const filePath = path.join(evidenceDir, evidence.fileName);

  try {
    await access(filePath);
  } catch {
    throw new ApiError(404, "Evidence file is missing from storage");
  }

  return {
    filePath,
    originalName: evidence.originalName ?? evidence.title
  };
};