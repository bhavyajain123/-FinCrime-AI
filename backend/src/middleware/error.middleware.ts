import type { RequestHandler,ErrorRequestHandler } from "express";
import {ApiError} from "../utils/ApiError.js";
import multer from "multer";

export const notFoundHandler: RequestHandler=(req,_res, next)=>{
    next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));

};
export const errorHandler: ErrorRequestHandler=(error,_req, res, _next)=>{
    if (error instanceof multer.MulterError) {
  const message =
    error.code === "LIMIT_FILE_SIZE"
      ? "File size cannot exceed 10 MB"
      : error.message;

  res.status(400).json({
    success: false,
    message
  });
  return;
}
     if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
    return;
  }

  console.error(error);

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
};
