import type {RequestHandler} from "express";

import {
  createUser as createUserService,
  getUsers as getUsersService,
  getUserById as getUserByIdService,
  updateUser as updateUserService,
  updateUserStatus as updateUserStatusService,
  getAssignableUsers as getAssignableUsersService
} from "./user.service.js";



import {ApiError} from "../../utils/ApiError.js";

export const createUser: RequestHandler = async (req, res) => {
  const data = await createUserService(req.body);

  res.status(201).json({success: true,message: "User created successfully",data});
};

export const getUsers: RequestHandler = async (req, res) =>{
  const data = await getUsersService({
    search: req.query.search,
    role: req.query.role,
    isActive: req.query.isActive,
    page: req.query.page,
    limit: req.query.limit
  });

  res.status(200).json({
    success: true,
    message: "Users fetched successfully",
    data
  });
};

export const getUserById: RequestHandler = async (req, res) => {
  const userId = req.params.userId;

  if (typeof userId !== "string") {
    throw new ApiError(400, "Invalid user ID");
  }

  const data = await getUserByIdService(userId);

  res.status(200).json({
    success: true,
    message: "User fetched successfully",
    data
  });
};

export const updateUser: RequestHandler = async (req, res) => {
  const userId = req.params.userId;

  if (typeof userId !== "string") {
    throw new ApiError(400, "Invalid user ID");
  }

  const data = await updateUserService(
    userId,
    req.user!.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "User updated successfully",
    data
  });
};

export const updateUserStatus: RequestHandler = async (req, res) => {
  const userId = req.params.userId;

  if (typeof userId !== "string") {
    throw new ApiError(400, "Invalid user ID");
  }

  const data = await updateUserStatusService(
    userId,
    req.user!.id,
    req.body.isActive
  );

  res.status(200).json({
    success: true,
    message: "User status updated successfully",
    data
  });
};

export const getAssignableUsers: RequestHandler = async (_req, res) => {
  const users = await getAssignableUsersService();

  res.status(200).json({
    success: true,
    message: "Assignable users fetched successfully",
    data: users
  });
};