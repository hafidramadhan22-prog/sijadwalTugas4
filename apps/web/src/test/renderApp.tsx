import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { App } from "../App";
import { AuthProvider } from "../features/auth/AuthContext";
import { mockAccounts } from "../mocks/fixtures";
import { MOCK_SESSION_KEY } from "../services/auth";
import type { UserRole } from "../types/domain";

export function renderApp(path: string, role?: UserRole, state?: unknown) {
  if (role) {
    const user = mockAccounts.find((account) => account.role === role);
    if (!user) throw new Error(`Akun mock ${role} tidak tersedia.`);
    window.localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(user));
  }
  return render(
    <MemoryRouter
      initialEntries={[state === undefined ? path : { pathname: path, state }]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}
