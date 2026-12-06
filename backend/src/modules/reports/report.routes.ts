import {Router} from "express";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";

import {
  getSummary,
  getTransactions,
  getFraud,
  getAML,
  getAudit,
  exportReportCSV,
} from "./report.controller.js";
import {
  createReportJob,
  getReportJobStatus,
  downloadReportJob,
} from "./report.controller.js";


const router = Router();

router.use(authenticate);
router.use(allowRoles("admin", "analyst"));

router.get("/summary", getSummary);
router.get("/transactions", getTransactions);
router.get("/fraud", getFraud);
router.get("/aml", getAML);
router.get("/audit", getAudit);
router.get("/export/:reportType", exportReportCSV);
router.post("/jobs", createReportJob);
router.get("/jobs/:jobId", getReportJobStatus);
router.get("/jobs/:jobId/download", downloadReportJob);


export default router;