
import {Router} from "express";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";
import {validateBody} from "../../middleware/validate.middleware.js";

import {createAMLReviewSchema,assignAMLReviewSchema,updateAMLReviewStatusSchema,} from "./aml.validation.js";

import {
  createAMLReview,
  getAMLReviews,
  getAMLReviewById,
  assignAMLReview,
  updateAMLReviewStatus,
} from "./aml.controller.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  allowRoles("admin", "analyst"),
  getAMLReviews
);


router.post(
  "/",
  allowRoles("admin", "analyst"),
  validateBody(createAMLReviewSchema),
  createAMLReview
);


router.get(
  "/:reviewId",
  allowRoles("admin", "analyst"),
  getAMLReviewById
);

router.patch(
  "/:reviewId/assign",
  allowRoles("admin", "analyst"),
  validateBody(assignAMLReviewSchema),
  assignAMLReview
);

router.patch(
  "/:reviewId/status",
  allowRoles("admin", "analyst"),
  validateBody(updateAMLReviewStatusSchema),
  updateAMLReviewStatus
);

export default router;
