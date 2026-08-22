import { mockAccounts, mockUsers } from "../../mocks/fixtures";
import { apiRequest, apiUrl, mockDelay, ServiceError } from "../../shared/api/client";
import { authPaths, isMockApi } from "../../shared/config/product";
import type {
  TelegramLoginChallenge,
  TelegramLoginChallengeStatus,
  User,
  UserRole,
} from "../../shared/types/domain";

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
        return await apiRequest<User>("/me", { timeoutMs: 4_000 });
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
      return apiRequest<User>("/auth/dev-login", {
        method: "POST",
        body: JSON.stringify({
          email:
            role === "admin"
              ? "admin.demo@telkomuniversity.ac.id"
              : "dosen.demo@telkomuniversity.ac.id",
        }),
      });
    }
    await mockDelay();
    const user = mockAccounts.find((account) => account.role === role);
    if (!user) throw new Error("Akun demo tidak tersedia.");
    window.localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(user));
    return user;
  },

  async signInWithEmail(email: string): Promise<User> {
    if (!isMockApi) {
      return apiRequest<User>("/auth/dev-login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
    }
    await mockDelay();
    const normalizedEmail = email.trim().toLowerCase();
    const user = mockUsers.find(
      (account) =>
        account.status === "active" &&
        account.email.toLowerCase() === normalizedEmail,
    );
    if (!user) {
      throw new Error(
        "Email belum terdaftar. Pada production, akun dibuat dan diverifikasi oleh Admin SiTa.",
      );
    }
    window.localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(user));
    return user;
  },

  async startTelegramLogin(): Promise<TelegramLoginChallenge> {
    if (isMockApi) {
      await mockDelay();
      return {
        challengeId: "mock-telegram-challenge-0001",
        browserToken: "mock-browser-token-0000000001",
        otp: "123456",
        telegramUrl: "https://t.me/sita_chatbot?start=login_demo",
        status: "pending",
        expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        pollAfterMs: 2000,
      };
    }
    return apiRequest<TelegramLoginChallenge>(authPaths.telegramChallenge, {
      method: "POST",
    });
  },

  async getTelegramLoginStatus(
    challengeId: string,
    browserToken: string,
    signal?: AbortSignal,
  ): Promise<TelegramLoginChallengeStatus> {
    if (isMockApi) {
      await mockDelay();
      return {
        challengeId,
        status: "pending",
        expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      };
    }
    return apiRequest<TelegramLoginChallengeStatus>(
      `${authPaths.telegramChallenge}/status`,
      {
        method: "POST",
        body: JSON.stringify({ challengeId, browserToken }),
        signal,
      },
    );
  },

  async completeTelegramLogin(
    challengeId: string,
    browserToken: string,
  ): Promise<User> {
    if (isMockApi) {
      await mockDelay();
      const user = mockAccounts.find((account) => account.role === "lecturer");
      if (!user) throw new Error("Akun dosen demo tidak tersedia.");
      window.localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(user));
      return user;
    }
    return apiRequest<User>(`${authPaths.telegramChallenge}/complete`, {
      method: "POST",
      body: JSON.stringify({ challengeId, browserToken }),
    });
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
