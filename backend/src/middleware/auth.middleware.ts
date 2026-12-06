import type { RequestHandler } from "express";
import { firebaseAuth } from "../config/firebase.js";
import User from "../modules/users/User.model.js";

export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication token required",
      });
      return;
    }

    const token = authHeader.slice(7);

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
      return;
    }

    const decoded = await firebaseAuth.verifyIdToken(token);

    const user = await User.findOne({ firebaseUid: decoded.uid }).select(
      "_id role isActive"
    );

    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        message: "Invalid or inactive user",
      });
      return;
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired Firebase token",
    });
  }
};