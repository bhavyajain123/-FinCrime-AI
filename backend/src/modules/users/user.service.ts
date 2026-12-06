import mongoose, { type FilterQuery } from "mongoose";

import User, { type IUser, type UserRole } from "./User.model.js";
import { hashPassword } from "../../security/password.js";
import { ApiError } from "../../utils/ApiError.js";

type CreateUserData = {
  name: string;
  email: string;
  password: string;
  role: UserRole;
};

type UpdateUserData = {
  name?: string;
  email?: string;
  role?: UserRole;
};

export const createUser = async (data: CreateUserData) => {
  const email = data.email.toLowerCase().trim();

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new ApiError(409, "Email is already registered");
  }

  const password = await hashPassword(data.password);

  const user = await User.create({
    name: data.name,
    email,
    password,
    role: data.role
  });

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive
  };
};

export const getUsers = async (filters: {
  search?: unknown;
  role?: unknown;
  isActive?: unknown;
  page?: unknown;
  limit?: unknown;
}) => {
  const page = filters.page === undefined ? 1 : Number(filters.page);
  const limit = filters.limit === undefined ? 10 : Number(filters.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw new ApiError(400, "Invalid page number");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, "Limit must be between 1 and 100");
  }

  const query: FilterQuery<IUser> = {};

  if (filters.role !== undefined && filters.role !== "") {
    if (
      typeof filters.role !== "string" ||
      !["admin", "analyst", "investigator"].includes(filters.role)
    ) {
      throw new ApiError(400, "Invalid user role");
    }

    query.role = filters.role as UserRole;
  }

  if (filters.isActive !== undefined && filters.isActive !== "") {
    if (filters.isActive !== "true" && filters.isActive !== "false") {
      throw new ApiError(400, "Invalid active status");
    }

    query.isActive = filters.isActive === "true";
  }

  if (filters.search !== undefined && filters.search !== "") {
    if (typeof filters.search !== "string" || filters.search.length > 100) {
      throw new ApiError(400, "Invalid search value");
    }

    const search = filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(search, "i");

    query.$or = [
      { name: pattern },
      { email: pattern }
    ];
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .select("name email role isActive createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    User.countDocuments(query)
  ]);

  return {
    users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getUserById = async (userId: string) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid user ID");
  }

  const user = await User.findById(userId)
    .select("name email role isActive createdAt updatedAt");

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return user;
};

export const updateUser = async (
  userId: string,
  actorId: string,
  data: UpdateUserData
) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid user ID");
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (actorId === userId && data.role && data.role !== user.role) {
    throw new ApiError(400, "You cannot change your own role");
  }

  if (data.email) {
    const email = data.email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email,
      _id: { $ne: user._id }
    });

    if (existingUser) {
      throw new ApiError(409, "Email is already registered");
    }

    user.email = email;
  }

  if (data.name !== undefined) {
    user.name = data.name;
  }

  if (data.role !== undefined && data.role !== user.role) {
    if (user.isActive && user.role === "admin" && data.role !== "admin") {
      const activeAdmins = await User.countDocuments({
        role: "admin",
        isActive: true
      });

      if (activeAdmins <= 1) {
        throw new ApiError(400, "Cannot change the role of the last active admin");
      }
    }

    user.role = data.role;
  }

  await user.save();

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive
  };
};

export const updateUserStatus = async (
  userId: string,
  actorId: string,
  isActive: boolean
) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid user ID");
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (actorId === userId && !isActive) {
    throw new ApiError(400, "You cannot deactivate your own account");
  }

  if (!isActive && user.isActive && user.role === "admin") {
    const activeAdmins = await User.countDocuments({
      role: "admin",
      isActive: true
    });

    if (activeAdmins <= 1) {
      throw new ApiError(400, "Cannot deactivate the last active admin");
    }
  }

  user.isActive = isActive;
  await user.save();

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive
  };
};
export const getAssignableUsers = async () => {
  return User.find({
    role: { $in: ["analyst", "investigator"] },
    isActive: true,
  })
    .select("_id name email role")
    .sort({ name: 1 })
    .lean();
};