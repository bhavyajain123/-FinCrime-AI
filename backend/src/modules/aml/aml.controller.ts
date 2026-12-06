
import {Request, Response, NextFunction} from "express";
import {
  createAMLReview as createAMLReviewService,
  getAMLReviews as getAMLReviewsService,
  getAMLReviewById as getAMLReviewByIdService,
  assignAMLReview as assignAMLReviewService,
  updateAMLReviewStatus as updateAMLReviewStatusService,
} from "./aml.service.js";

import AMLReview, {
  AMLReviewStatus,
  AMLRiskLevel,
} from "./AMLReview.model.js";

import User from "../users/User.model.js";

import {
  createNotification,
} from "../notifications/notification.service.js";


const sendAMLNotification = async (
  recipient: string,
  reviewId: string,
  title: string,
  message: string
) => {
  try {
    await createNotification({
      recipient,
      title,
      message,
      type: "aml",
      entityType: "aml_review",
      entityId: reviewId,
    });
  } catch (error) {
    console.error("AML notification failed:", error);
  }
};

const notifyAMLTeam = async (
  reviewId: string,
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
        sendAMLNotification(
          String(user._id),
          reviewId,
          "New AML review created",
          `A new AML review (${reviewId}) requires attention.`
        )
      )
    );
  } catch (error) {
    console.error("AML team notification failed:", error);
  }
};

export const createAMLReview = async (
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

const review = await createAMLReviewService(req.body, userId);

if (!review) {
  return res.status(500).json({
    success: false,
    message: "AML review could not be created",
  });
}

await notifyAMLTeam(String(review._id), userId);
    return res.status(201).json({
      success: true,
      message: "AML review created successfully",
      data: review,
    });
  } catch (error) {
    next(error);
  }
};


export const getAMLReviews = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await getAMLReviewsService({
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
          ? req.query.status as AMLReviewStatus
          : undefined,

      riskLevel:
        typeof req.query.riskLevel === "string"
          ? req.query.riskLevel as AMLRiskLevel
          : undefined,

      customer:
        typeof req.query.customer === "string"
          ? req.query.customer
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
      message: "AML reviews fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


export const getAMLReviewById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const reviewId = req.params.reviewId;

    if (typeof reviewId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid AML review ID",
      });
    }

    const review = await getAMLReviewByIdService(reviewId);

    return res.status(200).json({
      success: true,
      message: "AML review fetched successfully",
      data: review,
    });
  } catch (error) {
    next(error);
  }
};

export const assignAMLReview = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const reviewId = req.params.reviewId;
    const assignedTo = req.body.assignedTo;

    if (
      typeof reviewId !== "string" ||
      typeof assignedTo !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid review ID and assigned user ID are required",
      });
    }

    const review = await assignAMLReviewService(reviewId, assignedTo);

    await sendAMLNotification(
      assignedTo,
      reviewId,
      "AML review assigned to you",
      `AML review ${reviewId} has been assigned to you.`
    );

    return res.status(200).json({
      success: true,
      message: "AML review assigned successfully",
      data: review,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAMLReviewStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const reviewId = req.params.reviewId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (typeof reviewId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid AML review ID",
      });
    }

    const review = await updateAMLReviewStatusService(
      reviewId,
      req.body,
      userId
    );

    const reviewRecord = await AMLReview.findById(reviewId)
      .select("assignedTo createdBy")
      .lean();

    const recipients = new Set<string>();

    if (reviewRecord?.assignedTo) {
      recipients.add(String(reviewRecord.assignedTo));
    }

    if (reviewRecord?.createdBy) {
      recipients.add(String(reviewRecord.createdBy));
    }

    await Promise.all(
      Array.from(recipients)
        .filter((recipient) => recipient !== userId)
        .map((recipient) =>
          sendAMLNotification(
            recipient,
            reviewId,
            "AML review status updated",
            `AML review ${reviewId} status changed to ${req.body.status}.`
          )
        )
    );

    return res.status(200).json({
      success: true,
      message: "AML review status updated successfully",
      data: review,
    });
  } catch (error) {
    next(error);
  }
};
