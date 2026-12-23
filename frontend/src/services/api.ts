import axios from "axios";
import { env } from "../config/env";
import { auth } from "../config/firebase";

// Free hosting can take about a minute to wake up, so sign-in waits longer.
export const AUTH_TIMEOUT = 90000;

export const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  if (error.response) return error.response.data?.message || fallback;
  if (error.code === "ECONNABORTED") {
    return "Server is taking too long to respond. Please try again in a minute.";
  }
  return "Cannot reach the server. Please try again.";
};

export const api = axios.create({
  baseURL: env.apiBaseUrl.replace(/\/+$/, ""),
  timeout: 20000,
});

api.interceptors.request.use(async (config) => {
  const firebaseUser = auth.currentUser;

  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});