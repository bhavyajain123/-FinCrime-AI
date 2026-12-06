import { Router } from "express";
import { getGraph } from "./graph.controller.js";
import { authenticate } from "../../middleware/auth.middleware.js";
import { allowRoles } from "../../middleware/role.middleware.js";

const router = Router();

router.get(
  "/:entityType/:entityId",
  authenticate,
  allowRoles("admin", "analyst", "investigator"),
  getGraph
);

export default router;