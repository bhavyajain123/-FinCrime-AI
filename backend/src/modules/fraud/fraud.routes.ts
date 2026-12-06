
import {Router} from "express";
import {analyzeTransaction,getFraudAssessments,getAssessmentByTransaction, getDetectionRules,} from "./fraud.controller.js";
import {authenticate} from "../../middleware/auth.middleware.js";
import { allowRoles } from "../../middleware/role.middleware.js";

const router = Router();

router.use(authenticate);

router.get("/",allowRoles("admin", "analyst", "investigator"),getFraudAssessments);
router.get("/transaction/:transactionId",allowRoles("admin", "analyst", "investigator"),getAssessmentByTransaction);
router.get(
  "/rules",
  allowRoles("admin", "analyst", "investigator"),
  getDetectionRules
);
router.post("/analyze/:transactionId",allowRoles("admin", "analyst"),analyzeTransaction);

export default router;
