
import { Router } from "express";

import {
  deposit,
  withdraw,
  transfer,
  getTransactions,
  getTransactionById
} from "./transaction.controller.js";

import { authenticate } from "../../middleware/auth.middleware.js";
import { allowRoles } from "../../middleware/role.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";

import {
  depositSchema,
  withdrawalSchema,
  transferSchema
} from "./transaction.validation.js";

const router = Router();

router.use(authenticate);

router.post(
  "/deposit",
  allowRoles("admin", "analyst"),
  validateBody(depositSchema),
  deposit
);

router.post(
  "/withdrawal",
  allowRoles("admin", "analyst"),
  validateBody(withdrawalSchema),
  withdraw
);

router.post(
  "/transfer",
  allowRoles("admin", "analyst"),
  validateBody(transferSchema),
  transfer
);

router.get(
  "/",
  allowRoles("admin", "analyst", "investigator"),
  getTransactions
);

router.get(
  "/:id",
  allowRoles("admin", "analyst", "investigator"),
  getTransactionById
);

export default router;
