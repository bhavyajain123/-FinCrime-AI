
import {Router} from "express";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";

import {getAuditLogs,getAuditLogById,} from "./audit.controller.js";

const router = Router();

router.use(authenticate);
router.use(allowRoles("admin"));


router.get("/", getAuditLogs);

router.get("/:auditId", getAuditLogById);

export default router;
