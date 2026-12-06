import { signInWithCustomToken, signOut } from "firebase/auth";
import { auth } from "../config/firebase";
import { api } from "./api";
import type { User } from "../types/domain";

type BackendRole = "admin" | "analyst" | "investigator";

interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: BackendRole;
}

interface LoginResponse {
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

export const authService = {
  login: async (email: string, password: string): Promise<User> => {
    const response = await api.post<{ data: LoginResponse }>(
      "/auth/login",
      { email, password }
    );

    const { customToken, user } = response.data.data;

    await signInWithCustomToken(auth, customToken);

    return mapUser(user);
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