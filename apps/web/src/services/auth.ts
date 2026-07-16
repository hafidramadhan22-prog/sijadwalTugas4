import { isMockApi } from "../config/product";
import { mockAccounts } from "../mocks/fixtures";
import type { User, UserRole } from "../types/domain";
import { apiRequest, mockDelay } from "./client";

export const MOCK_SESSION_KEY = "sijadwal.mock-session";

export const authService = {
  async getCurrentUser(): Promise<User | null> {
    if (!isMockApi) {
      return apiRequest<User>("/me");
    }
    await mockDelay(40);
    const raw = window.localStorage.getItem(MOCK_SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      window.localStorage.removeItem(MOCK_SESSION_KEY);
      return null;
    }
  },

  async signInAs(role: UserRole): Promise<User> {
    if (!isMockApi) {
      throw new Error(
        "Mock sign-in dinonaktifkan. Gunakan endpoint OAuth atau magic link backend.",
      );
    }
    await mockDelay();
    const user = mockAccounts.find((account) => account.role === role);
    if (!user) throw new Error("Akun demo tidak tersedia.");
    window.localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(user));
    return user;
  },

  async signOut(): Promise<void> {
    await mockDelay(20);
    window.localStorage.removeItem(MOCK_SESSION_KEY);
  },
};
