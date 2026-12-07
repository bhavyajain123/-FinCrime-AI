
import type { RequestHandler } from "express";
import {
  loginUser,
  registerUser,
  getUserProfile,
} from "./auth.service.js";

export const register: RequestHandler = async (req, res) => {
  const { name, email, password } = req.body;

  const result = await registerUser(name, email, password);

  res.status(201).json({
    success: true,
    message: "Account created successfully",
    data: result,
  });
};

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
