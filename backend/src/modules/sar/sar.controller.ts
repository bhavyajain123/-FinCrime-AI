
import type { Request, Response, NextFunction } from "express";

import {
  generateSARReport,
  getSARReports,
  getSARReportById,
  updateSARNarrative,
  submitSARForReview,
  reviewSARReport,
  exportSARReportPDF,
} from "./sar.service.js";

import type { SARReportStatus } from "./SARReport.model.js";


export const generateSAR = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const reviewId = req.params.reviewId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (typeof reviewId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid AML review ID",
      });
      return;
    }

    const { reportType, additionalContext } = req.body;

    const report = await generateSARReport(
      reviewId,
      reportType,
      userId,
      additionalContext
    );

    res.status(201).json({
      success: true,
      message: `${reportType} draft generated successfully`,
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const getSARReportsList = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);
    const status = req.query.status;
    const amlReviewId = req.query.amlReviewId;

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid pagination values",
      });
      return;
    }

    const validStatuses: SARReportStatus[] = [
      "draft",
      "under_review",
      "approved",
      "rejected",
    ];

    if (
      status !== undefined &&
      (typeof status !== "string" ||
        !validStatuses.includes(status as SARReportStatus))
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid SAR report status",
      });
      return;
    }

    if (
      amlReviewId !== undefined &&
      typeof amlReviewId !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid AML review ID",
      });
      return;
    }

    const result = await getSARReports({
      page,
      limit,
      status: status as SARReportStatus | undefined,
      amlReviewId: amlReviewId as string | undefined,
    });

    res.status(200).json({
      success: true,
      data: result.reports,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};


export const getSARReport = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const reportId = req.params.reportId;

    if (typeof reportId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid SAR report ID",
      });
      return;
    }

    const report = await getSARReportById(reportId);

    res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const editSARNarrative = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    const reportId = req.params.reportId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (typeof reportId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid SAR report ID",
      });
      return;
    }

    const { narrative } = req.body;

    const report = await updateSARNarrative(
      reportId,
      narrative,
      userId,
      role
    );

    res.status(200).json({
      success: true,
      message: "SAR narrative updated successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const submitSAR = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    const reportId = req.params.reportId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (typeof reportId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid SAR report ID",
      });
      return;
    }

    const report = await submitSARForReview(
      reportId,
      userId,
      role
    );

    res.status(200).json({
      success: true,
      message: "SAR report submitted for review",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const reviewSAR = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const reviewerId = req.user?.id;
    const reportId = req.params.reportId;

    if (!reviewerId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (typeof reportId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid SAR report ID",
      });
      return;
    }

    const { decision, reviewNote } = req.body;

    const report = await reviewSARReport(
      reportId,
      reviewerId,
      decision,
      reviewNote
    );

    res.status(200).json({
      success: true,
      message: `SAR report ${decision} successfully`,
      data: report,
    });
  } catch (error) {
    next(error);
  }
};


export const exportSARPDF = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const reportId = req.params.reportId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (typeof reportId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid SAR report ID",
      });
      return;
    }

    const result = await exportSARReportPDF(reportId, userId);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${result.reportNumber}.pdf"`
    );

    result.pdf.pipe(res);
  } catch (error) {
    next(error);
  }
};
