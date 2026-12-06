import type { RequestHandler } from "express";
import { loginUser, getUserProfile } from "./auth.service.js";

export const login: RequestHandler = async (req, res) => {
  const { email, password } = req.body;

  const result = await loginUser(email, password);

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: result,
  });
};

export const getMe: RequestHandler = async (req, res) => {
  const user = await getUserProfile(req.user!.id);

  res.status(200).json({
    success: true,
    message: "Profile fetched successfully",
    data: user,
  });
};