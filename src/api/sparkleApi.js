import axios from "axios";
import api from "./axios";

// Same base URL as the rest of the panel: VITE_API_BASE_URL (ends with /api).
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5001/api";

// Public (no login) calls - the /sparkle form.
export const publicApi = axios.create({ baseURL: API_BASE_URL, timeout: 30000 });

// Admin calls (token is added by api/axios.js).
export { api };

export const errorText = (err, fallback = "Something went wrong.") =>
  err?.response?.data?.message ||
  (err?.code === "ERR_NETWORK" ? "Cannot reach the server." : err?.message) ||
  fallback;
