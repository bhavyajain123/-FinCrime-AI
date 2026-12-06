import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";

import { logger } from "../utils/logger.js";

const REPORT_RETENTION_DAYS = 7;

export const cleanupGeneratedReports = async () => {
  const reportsDirectory = path.resolve(
    process.cwd(),
    "storage",
    "reports"
  );

  const cutoffTime =
    Date.now() - REPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

  let files;

  try {
    files = await readdir(reportsDirectory, {
      withFileTypes: true,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      logger.info("Report cleanup skipped: directory does not exist");
      return {
        scannedFiles: 0,
        deletedFiles: 0,
      };
    }

    throw error;
  }

  let scannedFiles = 0;
  let deletedFiles = 0;

  for (const file of files) {
    if (!file.isFile() || path.extname(file.name).toLowerCase() !== ".csv") {
      continue;
    }

    scannedFiles++;

    const filePath = path.join(reportsDirectory, file.name);

    try {
      const fileStats = await stat(filePath);

      if (fileStats.mtimeMs >= cutoffTime) {
        continue;
      }

      await unlink(filePath);
      deletedFiles++;

      logger.info("Old report file deleted", {
        fileName: file.name,
      });
    } catch (error) {
      logger.error("Report cleanup failed for file", {
        fileName: file.name,
        error,
      });
    }
  }

  const result = {
    scannedFiles,
    deletedFiles,
    retentionDays: REPORT_RETENTION_DAYS,
  };

  logger.info("Report cleanup completed", result);

  return result;
};