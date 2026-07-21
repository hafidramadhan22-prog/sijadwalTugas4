import type { ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { roleHomeRoutes } from "./config/access";
import { LoadingScreen } from "./components/feedback";
import { RequireAccess } from "./features/auth/RequireAccess";
import { useAuth } from "./features/auth/AuthContext";
import { AppShell } from "./layouts/AppShell";
import { LoginPage } from "./pages/LoginPage";
import { TelegramLinkPage } from "./pages/TelegramLinkPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";
import { MilestonePage } from "./pages/MilestonePage";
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
import { showFutureWorkspaces } from "./config/product";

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

function FutureFeature({ children, milestone }: { children: ReactNode; milestone: string }) {
  return showFutureWorkspaces ? children : <MilestonePage milestone={milestone} />;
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
          <Route path="availability" element={<Guard role="lecturer" permission="availability:write-own"><AvailabilityPage /></Guard>} />
          <Route path="invitations" element={<Guard role="lecturer" permission="invitation:respond-own"><FutureFeature milestone="M5"><InvitationsPage /></FutureFeature></Guard>} />
          <Route path="invitations/:id" element={<Guard role="lecturer" permission="invitation:respond-own"><FutureFeature milestone="M5"><InvitationDetailPage /></FutureFeature></Guard>} />
          <Route path="schedule" element={<Guard role="lecturer" permission="schedule:read-own"><FutureFeature milestone="M5"><LecturerSchedulePage /></FutureFeature></Guard>} />
          <Route path="profile" element={<LecturerProfilePage />} />
        </Route>

        <Route path="coordinator" element={<RoleOutlet role="coordinator" />}>
          <Route path="dashboard" element={<FutureFeature milestone="M3–M4"><CoordinatorDashboardPage /></FutureFeature>} />
          <Route path="requests" element={<Guard role="coordinator" permission="request:read-all"><FutureFeature milestone="M3–M4"><RequestsPage /></FutureFeature></Guard>} />
          <Route path="requests/new" element={<Guard role="coordinator" permission="request:create"><FutureFeature milestone="M3–M4"><RequestFormPage /></FutureFeature></Guard>} />
          <Route path="requests/:id" element={<Guard role="coordinator" permission="request:read-all"><FutureFeature milestone="M3–M4"><RequestDetailPage /></FutureFeature></Guard>} />
          <Route path="requests/:id/results" element={<Guard role="coordinator" permission="request:resolve"><FutureFeature milestone="M3"><ResultsPage /></FutureFeature></Guard>} />
          <Route path="requests/:id/relaxation" element={<Guard role="coordinator" permission="relaxation:apply"><FutureFeature milestone="M3"><RelaxationPage /></FutureFeature></Guard>} />
          <Route path="requests/:id/approval" element={<Guard role="coordinator" permission="request:approve"><FutureFeature milestone="M4"><ApprovalPage /></FutureFeature></Guard>} />
          <Route path="calendar" element={<FutureFeature milestone="M3–M4"><CoordinatorCalendarPage /></FutureFeature>} />
          <Route path="audit" element={<Guard role="coordinator" permission="audit:read"><FutureFeature milestone="M4"><CoordinatorAuditPage /></FutureFeature></Guard>} />
        </Route>

        <Route path="admin" element={<RoleOutlet role="admin" />}>
          <Route path="dashboard" element={<FutureFeature milestone="Post-MVP"><AdminDashboardPage /></FutureFeature>} />
          <Route path="users" element={<Guard role="admin" permission="user:read"><FutureFeature milestone="Post-MVP"><UsersPage /></FutureFeature></Guard>} />
          <Route path="users/:id" element={<Guard role="admin" permission="user:manage"><FutureFeature milestone="Post-MVP"><UserDetailPage /></FutureFeature></Guard>} />
          <Route path="roles" element={<Guard role="admin" permission="user:manage"><FutureFeature milestone="Post-MVP"><RolesPage /></FutureFeature></Guard>} />
          <Route path="settings" element={<Guard role="admin" permission="settings:manage"><FutureFeature milestone="Post-MVP"><SettingsPage /></FutureFeature></Guard>} />
          <Route path="academic-periods" element={<Guard role="admin" permission="settings:manage"><FutureFeature milestone="Post-MVP"><AcademicPeriodsPage /></FutureFeature></Guard>} />
          <Route path="integrations" element={<Guard role="admin" permission="settings:read"><FutureFeature milestone="M5"><IntegrationsPage /></FutureFeature></Guard>} />
          <Route path="audit-logs" element={<Guard role="admin" permission="audit:read"><FutureFeature milestone="Post-MVP"><AdminAuditLogsPage /></FutureFeature></Guard>} />
          <Route path="system-status" element={<Guard role="admin" permission="settings:read"><FutureFeature milestone="Post-MVP"><SystemStatusPage /></FutureFeature></Guard>} />
        </Route>

        <Route path="dashboard" element={<HomeRedirect />} />
        <Route path="availability" element={<Navigate to="/lecturer/availability" replace />} />
        <Route path="requests/new" element={<Navigate to="/coordinator/requests/new" replace />} />
        <Route path="requests/:id" element={<Guard role="coordinator" permission="request:read-all"><FutureFeature milestone="M3–M4"><RequestDetailPage /></FutureFeature></Guard>} />
        <Route path="requests/:id/results" element={<Guard role="coordinator" permission="request:resolve"><FutureFeature milestone="M3"><ResultsPage /></FutureFeature></Guard>} />
        <Route path="requests/:id/relaxation" element={<Guard role="coordinator" permission="relaxation:apply"><FutureFeature milestone="M3"><RelaxationPage /></FutureFeature></Guard>} />
        <Route path="requests/:id/approval" element={<Guard role="coordinator" permission="request:approve"><FutureFeature milestone="M4"><ApprovalPage /></FutureFeature></Guard>} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
