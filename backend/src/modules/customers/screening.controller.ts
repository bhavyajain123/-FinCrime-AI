import {randomUUID} from "node:crypto";
import mongoose from "mongoose";
import type {RequestHandler} from "express";

import {screeningQueue} from "../../queues/screening.queue.js";
import {screeningRequestSchema} from "./screening.validation.js";
import {logger} from "../../utils/logger.js";

export const submitCustomerScreening: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const customerId = req.params.id;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (
      typeof customerId !== "string" ||
      !mongoose.isValidObjectId(customerId)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
      return;
    }

    const parsed = screeningRequestSchema.safeParse(req.body ?? {});

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid screening request",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const job = await screeningQueue.add(
      "screen-customer",
      {
        customerId,
        initiatedBy: userId,
        ...parsed.data,
      },
      {
        jobId: `screening-${randomUUID()}`,
      }
    );

    logger.info("Customer screening queued", {
      customerId,
      jobId: job.id,
      requestedBy: userId,
    });

    res.status(202).json({
      success: true,
      message: "Customer screening queued successfully",
      data: {
        jobId: job.id,
        state: "waiting",
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getCustomerScreeningJob: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const jobId = req.params.jobId;

    if (typeof jobId !== "string" || !jobId.startsWith("screening-")) {
      res.status(400).json({
        success: false,
        message: "Invalid screening job ID",
      });
      return;
    }

    const job = await screeningQueue.getJob(jobId);

    if (!job) {
      res.status(404).json({
        success: false,
        message: "Screening job not found",
      });
      return;
    }

    if (
      req.user?.role !== "admin" &&
      job.data.initiatedBy !== req.user?.id
    ) {
      res.status(403).json({
        success: false,
        message: "You cannot access this screening result",
      });
      return;
    }

    const state = await job.getState();

    res.status(200).json({
      success: true,
      message: "Screening job status fetched successfully",
      data: {
        jobId,
        state,
        result: state === "completed" ? job.returnvalue : undefined,
        error: state === "failed" ? job.failedReason : undefined,
      },
    });
  } catch (error) {
    next(error);
  }
};