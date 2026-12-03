import { api } from "../lib/axios";
import type { AuthResponse, UserDto } from "../types/auth";

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

const TOKEN_KEY = "techxpress_token";
const REFRESH_KEY = "techxpress_refresh_token";
const USER_KEY = "techxpress_user";

function persistSession(data: AuthResponse) {
  if (data.token) {
    localStorage.setItem(TOKEN_KEY, data.token);
  }
  if (data.refreshToken) {
    localStorage.setItem(REFRESH_KEY, data.refreshToken);
  }
  if (data.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await api.post<AuthResponse>("/auth/login", payload);
    persistSession(res.data);
    return res.data;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await api.post<AuthResponse>("/auth/register", payload);
    persistSession(res.data);
    return res.data;
  },

  async getMe(): Promise<UserDto | null> {
    try {
      const res = await api.get<UserDto>("/auth/me");
      if (res.data) {
        localStorage.setItem(USER_KEY, JSON.stringify(res.data));
        return res.data;
      }
    } catch {
      // not logged in
    }
    return null;
  },

  async updateProfile(payload: { fullName: string; phoneNumber?: string }): Promise<UserDto> {
    const res = await api.put<UserDto>("/auth/me", payload);
    localStorage.setItem(USER_KEY, JSON.stringify(res.data));
    return res.data;
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<{ message?: string }> {
    const res = await api.post<{ message?: string }>("/auth/change-password", payload);
    return res.data;
  },

  async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> {
    const res = await api.post<{ message: string; resetToken?: string }>("/auth/forgot-password", { email });
    return res.data;
  },

  async resetPassword(payload: { email: string; token: string; newPassword: string }): Promise<{ message?: string }> {
    const res = await api.post<{ message?: string }>("/auth/reset-password", payload);
    return res.data;
  },

  logout(): void {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (refreshToken && localStorage.getItem(TOKEN_KEY)) {
      void api.post("/auth/logout", { refreshToken }).catch(() => {});
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getStoredUser(): UserDto | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  isAuthenticated(): boolean {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },

  hasPermission(user: UserDto | null, permission: string): boolean {
    if (!user) return false;
    if (user.roles?.some((r) => r === "Admin" || r === "SuperAdmin")) return true;
    return Boolean(user.permissions?.includes(permission));
  },
};
