import axios from "axios";
import { env } from "../config/env";
import { auth } from "../config/firebase";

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