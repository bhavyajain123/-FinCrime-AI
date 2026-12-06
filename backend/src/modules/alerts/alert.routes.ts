
import {Router} from "express";
import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";
import {validateBody} from "../../middleware/validate.middleware.js";

import {createAlertSchema,assignAlertSchema,updateAlertStatusSchema,} from "./alert.validation.js";

import {
  createAlert,
  getAlerts,
  getAlertById,
  assignAlert,
  updateAlertStatus,
} from "./alert.controller.js";

const router = Router();
router.use(authenticate);


router.get("/",allowRoles("admin", "analyst"),getAlerts);
router.post( "/",allowRoles("admin", "analyst"),validateBody(createAlertSchema),createAlert);
router.get("/:alertId",allowRoles("admin", "analyst"),getAlertById);
router.patch("/:alertId/assign", allowRoles("admin", "analyst"), validateBody(assignAlertSchema),assignAlert);


router.patch(
  "/:alertId/status",
  allowRoles("admin", "analyst"),
  validateBody(updateAlertStatusSchema),
  updateAlertStatus
);

export default router;
