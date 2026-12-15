import axios from "axios";

export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(/\/$/, "");
const TOKEN_KEY = "sparkle_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// Admin calls (sends the login token)
export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 30000 });
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes("/auth/login");
    if (err.response?.status === 401 && !isLogin) {
      setToken(null);
      if (window.location.pathname !== "/login") window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Public form calls (no token)
export const publicApi = axios.create({ baseURL: `${API_URL}/api`, timeout: 30000 });

// "/uploads/sparkle/x.jpg" -> full URL
export const fileUrl = (p) => (!p ? "" : /^https?:/i.test(p) ? p : `${API_URL}${p}`);

export const errorText = (err, fallback = "Something went wrong.") =>
  err?.response?.data?.message || (err?.code === "ERR_NETWORK" ? "Cannot reach the server." : err?.message) || fallback;
