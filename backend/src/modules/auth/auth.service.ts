
import User from "../users/User.model.js";
import { comparePassword, hashPassword } from "../../security/password.js";
import { firebaseAuth } from "../../config/firebase.js";
import { ApiError } from "../../utils/ApiError.js";

export const registerUser = async (name: string, email: string, password: string) => {
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new ApiError(409, "Email is already registered");
  }

  const hashedPassword = await hashPassword(password);

  const user = new User({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: "analyst",
    isActive: true,
  });

  // Use the MongoDB user ID as the Firebase UID.
  user.firebaseUid = user._id.toString();

  try {
    await user.save();
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new ApiError(409, "Email is already registered");
    }

    throw error;
  }

  const customToken = await firebaseAuth.createCustomToken(user.firebaseUid);

  return {
    customToken,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    },
  };
};

export const loginUser = async (email: string, password: string) => {
  const user = await User.findOne({
    email: email.toLowerCase().trim(),
  }).select("+password +firebaseUid");

  if (!user || !user.password) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isValid = await comparePassword(password, user.password);

  if (!isValid) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw new ApiError(403, "Your account is inactive");
  }

  if (!user.firebaseUid) {
    user.firebaseUid = user._id.toString();
    await user.save();
  }

  const customToken = await firebaseAuth.createCustomToken(user.firebaseUid);

  return {
    customToken,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    },
  };
};

export const getUserProfile = async (userId: string) => {
  const user = await User.findById(userId).select(
    "name email role isActive createdAt"
  );

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return user;
};
