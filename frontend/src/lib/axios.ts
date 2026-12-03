import axios, { type InternalAxiosRequestConfig } from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5132/api",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("techxpress_token");
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem("techxpress_refresh_token");
  if (!refreshToken) return null;

  try {
    const res = await axios.post(
      `${api.defaults.baseURL}/auth/refresh`,
      { refreshToken },
      { headers: { "Content-Type": "application/json" } }
    );
    if (res.data?.token) {
      localStorage.setItem("techxpress_token", res.data.token);
      if (res.data.refreshToken) {
        localStorage.setItem("techxpress_refresh_token", res.data.refreshToken);
      }
      if (res.data.user) {
        localStorage.setItem("techxpress_user", JSON.stringify(res.data.user));
      }
      return res.data.token as string;
    }
  } catch {
    // refresh failed
  }
  return null;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retry && !original.url?.includes("/auth/refresh")) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      if (newToken && original.headers) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }

      const hadToken = Boolean(localStorage.getItem("techxpress_token"));
      localStorage.removeItem("techxpress_token");
      localStorage.removeItem("techxpress_refresh_token");
      localStorage.removeItem("techxpress_user");
      if (hadToken) {
        window.dispatchEvent(new CustomEvent("techxpress:unauthorized"));
      }
    }
    return Promise.reject(error);
  }
);
