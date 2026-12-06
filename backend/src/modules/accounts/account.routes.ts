
import {Router} from "express";

import {
  createAccount,
  getAccounts,
  getAccountById,
  updateAccountStatus
} from "./account.controller.js";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";
import {validateBody} from "../../middleware/validate.middleware.js";

import {
  createAccountSchema,
  updateAccountSchema
} from "./account.validation.js";

const router = Router();

router.use(authenticate);


router.get(
  "/",
  allowRoles("admin", "analyst", "investigator"),
  getAccounts
);


router.post(
  "/",
  allowRoles("admin", "analyst"),
  validateBody(createAccountSchema),
  createAccount
);


router.get(
  "/:id",
  allowRoles("admin", "analyst", "investigator"),
  getAccountById
);


router.patch(
  "/:id/status",
  allowRoles("admin"),
  validateBody(updateAccountSchema),
  updateAccountStatus
);

export default router;
