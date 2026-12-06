import {Router} from "express";

import {authenticate} from "../../middleware/auth.middleware.js";
import {allowRoles} from "../../middleware/role.middleware.js";

import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from "./notification.controller.js";

const router = Router();

router.use(authenticate);
router.use(allowRoles("admin", "analyst", "investigator"));

router.get("/", getNotifications);

router.get("/unread-count", getUnreadCount);

router.patch("/read-all", markAllAsRead);

router.patch("/:notificationId/read", markAsRead);

export default router;