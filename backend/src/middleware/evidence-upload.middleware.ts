import multer from "multer";
import path from "node:path";
import {mkdirSync} from "node:fs";
import {randomUUID} from "node:crypto";

import {ApiError} from "../utils/ApiError.js";

export const evidenceDir = path.resolve(process.cwd(),"uploads","evidence");
mkdirSync(evidenceDir, { recursive: true });

const allowedTypes: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
  ".csv": ["text/csv", "application/csv", "application/vnd.ms-excel"]
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, evidenceDir);
  },
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${randomUUID()}${extension}`);
  }
});

export const uploadEvidence = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const types = allowedTypes[extension];

    if (!types || !types.includes(file.mimetype)) {
      callback(
        new ApiError(400, "Only PDF, JPG, PNG and CSV files are allowed")
      );
      return;
    }

    callback(null, true);
  }
});