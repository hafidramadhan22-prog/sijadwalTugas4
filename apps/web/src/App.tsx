import type { ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { roleHomeRoutes } from "./config/access";
import { LoadingScreen } from "./components/feedback";
import { RequireAccess } from "./features/auth/RequireAccess";
import { useAuth } from "./features/auth/AuthContext";
import { AppShell } from "./layouts/AppShell";
import { LoginPage } from "./pages/LoginPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { AvailabilityPage } from "./pages/lecturer/AvailabilityPage";
import {
  InvitationDetailPage,
  InvitationsPage,
  LecturerDashboardPage,
  LecturerProfilePage,
  LecturerSchedulePage,
} from "./pages/lecturer/LecturerPages";
import { RequestFormPage } from "./pages/coordinator/RequestFormPage";
import {
  CoordinatorAuditPage,
  CoordinatorCalendarPage,
  CoordinatorDashboardPage,
  RequestDetailPage,
  RequestsPage,
} from "./pages/coordinator/CoordinatorOverviewPages";
import {
  ApprovalPage,
  RelaxationPage,
  ResultsPage,
} from "./pages/coordinator/CoordinatorFlowPages";
import {
  AcademicPeriodsPage,
  AdminAuditLogsPage,
  AdminDashboardPage,
  IntegrationsPage,
  RolesPage,
  SettingsPage,
  SystemStatusPage,
  UserDetailPage,
  UsersPage,
} from "./pages/admin/AdminPages";
import type { Permission, UserRole } from "./types/domain";

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return <Navigate to={user ? roleHomeRoutes[user.role] : "/login"} replace />;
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
      <Route path="/403" element={<ForbiddenPage />} />

      <Route element={<RequireAccess><AppShell /></RequireAccess>}>
        <Route path="lecturer" element={<RoleOutlet role="lecturer" />}>
          <Route path="dashboard" element={<LecturerDashboardPage />} />
          <Route path="availability" element={<Guard role="lecturer" permission="availability:write-own"><AvailabilityPage /></Guard>} />
          <Route path="invitations" element={<Guard role="lecturer" permission="invitation:respond-own"><InvitationsPage /></Guard>} />
          <Route path="invitations/:id" element={<Guard role="lecturer" permission="invitation:respond-own"><InvitationDetailPage /></Guard>} />
          <Route path="schedule" element={<Guard role="lecturer" permission="schedule:read-own"><LecturerSchedulePage /></Guard>} />
          <Route path="profile" element={<LecturerProfilePage />} />
        </Route>

        <Route path="coordinator" element={<RoleOutlet role="coordinator" />}>
          <Route path="dashboard" element={<CoordinatorDashboardPage />} />
          <Route path="requests" element={<Guard role="coordinator" permission="request:read-all"><RequestsPage /></Guard>} />
          <Route path="requests/new" element={<Guard role="coordinator" permission="request:create"><RequestFormPage /></Guard>} />
          <Route path="requests/:id" element={<Guard role="coordinator" permission="request:read-all"><RequestDetailPage /></Guard>} />
          <Route path="requests/:id/results" element={<Guard role="coordinator" permission="request:resolve"><ResultsPage /></Guard>} />
          <Route path="requests/:id/relaxation" element={<Guard role="coordinator" permission="relaxation:apply"><RelaxationPage /></Guard>} />
          <Route path="requests/:id/approval" element={<Guard role="coordinator" permission="request:approve"><ApprovalPage /></Guard>} />
          <Route path="calendar" element={<CoordinatorCalendarPage />} />
          <Route path="audit" element={<Guard role="coordinator" permission="audit:read"><CoordinatorAuditPage /></Guard>} />
        </Route>

        <Route path="admin" element={<RoleOutlet role="admin" />}>
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="users" element={<Guard role="admin" permission="user:read"><UsersPage /></Guard>} />
          <Route path="users/:id" element={<Guard role="admin" permission="user:manage"><UserDetailPage /></Guard>} />
          <Route path="roles" element={<Guard role="admin" permission="user:manage"><RolesPage /></Guard>} />
          <Route path="settings" element={<Guard role="admin" permission="settings:manage"><SettingsPage /></Guard>} />
          <Route path="academic-periods" element={<Guard role="admin" permission="settings:manage"><AcademicPeriodsPage /></Guard>} />
          <Route path="integrations" element={<Guard role="admin" permission="settings:read"><IntegrationsPage /></Guard>} />
          <Route path="audit-logs" element={<Guard role="admin" permission="audit:read"><AdminAuditLogsPage /></Guard>} />
          <Route path="system-status" element={<Guard role="admin" permission="settings:read"><SystemStatusPage /></Guard>} />
        </Route>

        <Route path="dashboard" element={<HomeRedirect />} />
        <Route path="availability" element={<Navigate to="/lecturer/availability" replace />} />
        <Route path="requests/new" element={<Navigate to="/coordinator/requests/new" replace />} />
        <Route path="requests/:id" element={<Guard role="coordinator" permission="request:read-all"><RequestDetailPage /></Guard>} />
        <Route path="requests/:id/results" element={<Guard role="coordinator" permission="request:resolve"><ResultsPage /></Guard>} />
        <Route path="requests/:id/relaxation" element={<Guard role="coordinator" permission="relaxation:apply"><RelaxationPage /></Guard>} />
        <Route path="requests/:id/approval" element={<Guard role="coordinator" permission="request:approve"><ApprovalPage /></Guard>} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
