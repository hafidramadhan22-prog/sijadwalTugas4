import type { ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AdminDashboardPage, AdminEventDetailPage, AdminEventsPage, AdminIntegrationsPage, AdminUsersPage } from "../features/admin/AdminPages";
import { useAuth } from "../features/auth/AuthContext";
import { RequireAccess } from "../features/auth/RequireAccess";
import {
  AdminAvailabilityPage,
  LecturerAvailabilityPage,
} from "../features/availability/AvailabilityPages";
import { TelegramLinkPage } from "../features/integrations/telegram/TelegramLinkPage";
import {
  LecturerDashboardPage,
  LecturerEventDetailPage,
  LecturerEventsPage,
  LecturerInvitationsPage,
  NewLecturerEventPage,
} from "../features/meetings/MeetingPages";
import { LecturerProfilePage } from "../features/profile/LecturerProfilePage";
import { ForbiddenPage } from "../features/public/ForbiddenPage";
import { LoginPage } from "../features/public/LoginPage";
import { NotFoundPage } from "../features/public/NotFoundPage";
import { LoadingScreen } from "../shared/components/feedback";
import { roleHomeRoutes } from "../shared/config/access";
import { AppShell } from "./AppShell";
import type { Permission, UserRole } from "../shared/types/domain";

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return <Navigate to={user ? roleHomeRoutes[user.role] : "/login"} replace />;
}

function AvailabilityRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user.role === "lecturer" ? "/lecturer/availability" : "/admin/availability"}
      replace
    />
  );
}

function Guard({
  role,
  permission,
  children,
}: {
  role: UserRole;
  permission?: Permission;
  children: ReactNode;
}) {
  return (
    <RequireAccess allowedRoles={[role]} permission={permission}>
      {children}
    </RequireAccess>
  );
}

function RoleOutlet({ role }: { role: UserRole }) {
  return (
    <RequireAccess allowedRoles={[role]}>
      <Outlet />
    </RequireAccess>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/link/telegram" element={<TelegramLinkPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route element={<RequireAccess><AppShell /></RequireAccess>}>
        <Route path="lecturer" element={<RoleOutlet role="lecturer" />}>
          <Route path="dashboard" element={<LecturerDashboardPage />} />
          <Route path="events" element={<Guard role="lecturer" permission="event:read-own"><LecturerEventsPage /></Guard>} />
          <Route path="events/new" element={<Guard role="lecturer" permission="event:create"><NewLecturerEventPage /></Guard>} />
          <Route path="events/:id" element={<Guard role="lecturer" permission="event:read-own"><LecturerEventDetailPage /></Guard>} />
          <Route path="invitations" element={<Guard role="lecturer" permission="invitation:respond-own"><LecturerInvitationsPage /></Guard>} />
          <Route path="availability" element={<Guard role="lecturer" permission="availability:manage-own"><LecturerAvailabilityPage /></Guard>} />
          <Route path="profile" element={<LecturerProfilePage />} />
        </Route>

        <Route path="admin" element={<RoleOutlet role="admin" />}>
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="events" element={<Guard role="admin" permission="event:read-all"><AdminEventsPage /></Guard>} />
          <Route path="events/:id" element={<Guard role="admin" permission="event:read-all"><AdminEventDetailPage /></Guard>} />
          <Route path="availability" element={<Guard role="admin" permission="availability:read-all"><AdminAvailabilityPage /></Guard>} />
          <Route path="users" element={<Guard role="admin" permission="user:read"><AdminUsersPage /></Guard>} />
          <Route path="integrations" element={<Guard role="admin" permission="integration:read"><AdminIntegrationsPage /></Guard>} />
          <Route path="roles" element={<Navigate to="/admin/users" replace />} />
          <Route path="settings" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="academic-periods" element={<Navigate to="/admin/events" replace />} />
          <Route path="audit-logs" element={<Navigate to="/admin/events" replace />} />
          <Route path="system-status" element={<Navigate to="/admin/integrations" replace />} />
        </Route>

        <Route path="dashboard" element={<HomeRedirect />} />
        <Route path="availability" element={<AvailabilityRedirect />} />
        <Route path="coordinator/*" element={<Navigate to="/" replace />} />
        <Route path="requests/*" element={<Navigate to="/" replace />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
