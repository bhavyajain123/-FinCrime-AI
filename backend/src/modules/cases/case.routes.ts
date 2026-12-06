import {Router} from "express";
import {uploadEvidence} from "../../middleware/evidence-upload.middleware.js";
import {
  createCase,
  getCases,
  getCaseById,
  assignCase,
  updateCaseStatus,
  addCaseNote,
  addCaseEvidence,
  uploadCaseEvidence,
downloadCaseEvidence
} from "./case.controller.js";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";

const router = Router();

router.use(authenticate);

router.get("/",allowRoles("admin", "analyst", "investigator"),getCases);
router.get( "/:caseId",allowRoles("admin", "analyst", "investigator"),getCaseById);
router.post("/",allowRoles("admin", "analyst"),createCase);
router.patch("/:caseId/assign",allowRoles("admin", "analyst"),assignCase);
router.patch("/:caseId/status",allowRoles("admin", "analyst", "investigator"),updateCaseStatus);
router.post("/:caseId/notes",allowRoles("admin", "analyst", "investigator"), addCaseNote);
router.post("/:caseId/evidence",allowRoles("admin", "analyst", "investigator"),addCaseEvidence);
router.post("/:caseId/evidence/upload",allowRoles("admin", "analyst", "investigator"),uploadEvidence.single("file"),uploadCaseEvidence);
router.get("/:caseId/evidence/:evidenceId/download", allowRoles("admin", "analyst", "investigator"),downloadCaseEvidence);

export default router;