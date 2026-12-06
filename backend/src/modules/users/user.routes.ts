
import { Router } from "express";

import {
  createUser,
  getUsers,
  getUserById,
  updateUser,
  updateUserStatus,
  getAssignableUsers,
} from "./user.controller.js";

import {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from "./user.validation.js";

import { authenticate } from "../../middleware/auth.middleware.js";
import { allowRoles } from "../../middleware/role.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";

const router = Router();

// Every user route requires a valid JWT.
router.use(authenticate);

// Admin and Analyst can fetch active assignment candidates.
router.get(
  "/assignees",
  allowRoles("admin", "analyst"),
  getAssignableUsers
);

// Remaining user-management routes are Admin-only.
router.use(allowRoles("admin"));

router.get("/", getUsers);

router.post(
  "/",
  validateBody(createUserSchema),
  createUser
);

router.get("/:userId", getUserById);

router.patch(
  "/:userId/status",
  validateBody(updateUserStatusSchema),
  updateUserStatus
);

router.patch(
  "/:userId",
  validateBody(updateUserSchema),
  updateUser
);

export default router;
