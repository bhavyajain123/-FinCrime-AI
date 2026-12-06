
import {Router} from "express";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";
import {validateBody} from "../../middleware/validate.middleware.js";

import {
  generateSAR,
  getSARReportsList,
  getSARReport,
  editSARNarrative,
  submitSAR,
  reviewSAR,
  exportSARPDF,
} from "./sar.controller.js";

import {
  generateSARSchema,
  updateSARNarrativeSchema,
  reviewSARSchema,
} from "./sar.validation.js";

const router = Router();

router.use(authenticate);


router.post(
  "/:reviewId/generate",
  allowRoles("admin", "analyst"),
  validateBody(generateSARSchema),
  generateSAR
);


router.get(
  "/",
  allowRoles("admin", "analyst", "investigator"),
  getSARReportsList
);


router.get(
  "/:reportId",
  allowRoles("admin", "analyst", "investigator"),
  getSARReport
);
router.get(
  "/:reportId/export",
  allowRoles("admin"),
  exportSARPDF
);


router.patch(
  "/:reportId/narrative",
  allowRoles("admin", "analyst"),
  validateBody(updateSARNarrativeSchema),
  editSARNarrative
);


router.patch(
  "/:reportId/submit",
  allowRoles("admin", "analyst"),
  submitSAR
);

router.patch(
  "/:reportId/review",
  allowRoles("admin"),
  validateBody(reviewSARSchema),
  reviewSAR
);



export default router;
