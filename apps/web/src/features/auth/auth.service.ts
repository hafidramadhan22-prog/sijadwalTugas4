import { mockAccounts } from "../../mocks/fixtures";
import { apiRequest, apiUrl, mockDelay, ServiceError } from "../../shared/api/client";
import { authPaths, isMockApi } from "../../shared/config/product";
import type { User, UserRole } from "../../shared/types/domain";

export const MOCK_SESSION_KEY = "sijadwal.mock-session";

function isDemoUser(value: unknown): value is User {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<User>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.email === "string" &&
    (candidate.role === "lecturer" || candidate.role === "admin")
  );
}

function requireConfiguredPath(path: string, label: string): string {
  if (!path) {
    throw new Error(
      `${label} belum dikonfigurasi. Isi path integrasi pada apps/web/.env.`,
    );
  }
  return path;
}

function safeReturnTo(returnTo?: string): string {
  return returnTo?.startsWith("/") && !returnTo.startsWith("//")
    ? returnTo
    : "/";
}

export const authService = {
  async getCurrentUser(): Promise<User | null> {
    if (!isMockApi) {
      try {
        return await apiRequest<User>("/me");
      } catch (caught) {
        if (caught instanceof ServiceError && caught.status === 401) return null;
        throw caught;
      }
    }
    await mockDelay(40);
    const raw = window.localStorage.getItem(MOCK_SESSION_KEY);
    if (!raw) return null;
    try {
      const stored = JSON.parse(raw) as unknown;
      if (isDemoUser(stored)) return stored;
      window.localStorage.removeItem(MOCK_SESSION_KEY);
      return null;
    } catch {
      window.localStorage.removeItem(MOCK_SESSION_KEY);
      return null;
    }
  },

  startOAuth(provider: "google" | "microsoft", returnTo?: string): void {
    const path = requireConfiguredPath(
      authPaths[provider],
      `OAuth ${provider === "google" ? "Google" : "Microsoft"}`,
    );
    const target = new URL(apiUrl(path));
    target.searchParams.set("return_to", safeReturnTo(returnTo));
    window.location.assign(target.toString());
  },

  async requestMagicLink(email: string, returnTo?: string): Promise<void> {
    if (isMockApi) {
      await mockDelay();
      return;
    }
    const path = requireConfiguredPath(authPaths.magicLink, "Magic link");
    await apiRequest<void>(path, {
      method: "POST",
      body: JSON.stringify({ email, return_to: safeReturnTo(returnTo) }),
    });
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
    if (isMockApi) {
      await mockDelay(20);
      window.localStorage.removeItem(MOCK_SESSION_KEY);
      return;
    }
    const path = requireConfiguredPath(authPaths.logout, "Logout");
    await apiRequest<void>(path, { method: "POST" });
  },
};
