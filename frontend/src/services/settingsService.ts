import { api } from "./api";

export interface SettingsUser {
  _id?: string;
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  isActive?: boolean;
  createdAt?: string;
}

export interface BackendHealth {
  success: boolean;
  message?: string;
  timestamp?: string;
}

export const settingsService = {
  getProfile: async (): Promise<SettingsUser> => {
    const response = await api.get("/auth/me");
    return response.data.data;
  },

  getHealth: async (): Promise<BackendHealth> => {
    const response = await api.get("/health");
    return response.data;
  },

  getUnreadCount: async (): Promise<number> => {
    const response = await api.get("/notifications/unread-count");
    return response.data.data.unreadCount;
  },
};
