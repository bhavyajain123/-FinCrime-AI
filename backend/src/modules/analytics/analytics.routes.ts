import { Router } from "express";

import {
  getDashboard,
  getTrends
} from "./analytics.controller.js";

import { authenticate } from "../../middleware/auth.middleware.js";
import { allowRoles } from "../../middleware/role.middleware.js";

const router = Router();

router.use(authenticate);
router.use(allowRoles("admin", "analyst"));

router.get("/dashboard", getDashboard);
router.get("/trends", getTrends);

export default router;