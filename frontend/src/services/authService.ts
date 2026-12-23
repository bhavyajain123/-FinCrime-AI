
import { signInWithCustomToken, signOut } from "firebase/auth";
import { auth } from "../config/firebase";
import { api, AUTH_TIMEOUT } from "./api";
import type { User } from "../types/domain";

type BackendRole = "admin" | "analyst" | "investigator";

interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: BackendRole;
}

interface AuthResponse {
  customToken: string;
  user: BackendUser;
}

const mapUser = (user: BackendUser): User => {
  const roles: Record<BackendRole, User["role"]> = {
    admin: "Admin",
    analyst: "Analyst",
    investigator: "Investigator",
  };

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: roles[user.role],
  };
};

const completeSignIn = async (data: AuthResponse): Promise<User> => {
  await signInWithCustomToken(auth, data.customToken);
  return mapUser(data.user);
};

export const authService = {
  login: async (email: string, password: string): Promise<User> => {
    const response = await api.post<{ data: AuthResponse }>(
      "/auth/login",
      { email, password },
      { timeout: AUTH_TIMEOUT }
    );

    return completeSignIn(response.data.data);
  },

  register: async (
    name: string,
    email: string,
    password: string
  ): Promise<User> => {
    const response = await api.post<{ data: AuthResponse }>(
      "/auth/register",
      { name, email, password },
      { timeout: AUTH_TIMEOUT }
    );

    return completeSignIn(response.data.data);
  },

  me: async (): Promise<User> => {
    const response = await api.get<{ data: BackendUser }>("/auth/me");
    return mapUser(response.data.data);
  },

  logout: async () => {
    await signOut(auth);
    sessionStorage.removeItem("fincrime_token");
    sessionStorage.removeItem("fincrime_user");
  },
};
