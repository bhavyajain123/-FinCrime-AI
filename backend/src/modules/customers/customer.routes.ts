
import {Router} from "express";

import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deactivateCustomer
} from "./customer.controller.js";

import {validateBody} from "../../middleware/validate.middleware.js";
import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";

import {
  createCustomerSchema,
  updateCustomerSchema
} from "./customer.validation.js";
import {
  submitCustomerScreening,
  getCustomerScreeningJob,
} from "./screening.controller.js";

import { screeningRequestSchema } from "./screening.validation.js";

const router = Router();

router.use(authenticate);
router.post(
  "/:id/screen",
  allowRoles("admin", "analyst"),
  validateBody(screeningRequestSchema),
  submitCustomerScreening
);

router.get(
  "/screening/jobs/:jobId",
  allowRoles("admin", "analyst"),
  getCustomerScreeningJob
);


router.get(
  "/",
  allowRoles("admin", "analyst", "investigator"),
  getCustomers
);

router.post(
  "/",
  allowRoles("admin", "analyst"),
  validateBody(createCustomerSchema),
  createCustomer
);

router.get(
  "/:id",
  allowRoles("admin", "analyst", "investigator"),
  getCustomerById
);


router.patch(
  "/:id",
  allowRoles("admin", "analyst"),
  validateBody(updateCustomerSchema),
  updateCustomer
);

router.delete(
  "/:id",
  allowRoles("admin"),
  deactivateCustomer
);

export default router;
