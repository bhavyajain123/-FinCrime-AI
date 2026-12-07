
import { Router } from "express";
import { login, register, getMe } from "./auth.controller.js";
import { allowRoles } from "../../middleware/role.middleware.js";
import { loginSchema, registerSchema } from "./auth.validation.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/register", validateBody(registerSchema), register);
router.post("/login", validateBody(loginSchema), login);

router.get("/me", authenticate, getMe);

router.get(
  "/admin-check",
  authenticate,
  allowRoles("admin"),
  (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted",
    });
  }
);

export default router;
