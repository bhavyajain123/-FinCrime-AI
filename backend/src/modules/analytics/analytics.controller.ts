import type { RequestHandler } from "express";

import {
  getDashboardData,
  getMonthlyTrends
} from "./analytics.service.js";

import { ApiError } from "../../utils/ApiError.js";

export const getDashboard: RequestHandler = async (_req, res) => {
  const data = await getDashboardData();

  res.status(200).json({
    success: true,
    message: "Dashboard fetched successfully",
    data
  });
};

export const getTrends: RequestHandler = async (req, res) => {
  if (
    req.query.months !== undefined &&
    typeof req.query.months !== "string"
  ) {
    throw new ApiError(400, "Invalid months parameter");
  }

  const months =
    req.query.months === undefined ? 6 : Number(req.query.months);

  const data = await getMonthlyTrends(months);

  res.status(200).json({
    success: true,
    message: "Monthly trends fetched successfully",
    data
  });
};