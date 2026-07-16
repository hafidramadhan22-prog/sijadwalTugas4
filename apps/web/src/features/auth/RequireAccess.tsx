import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { hasPermission, isRoleAllowed } from "../../config/access";
import type { Permission, UserRole } from "../../types/domain";
import { LoadingScreen } from "../../components/feedback";
import { useAuth } from "./AuthContext";

interface RequireAccessProps {
  children: ReactNode;
  allowedRoles?: readonly UserRole[];
  permission?: Permission;
}

export function RequireAccess({
  children,
  allowedRoles,
  permission,
}: RequireAccessProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  const roleAllowed = !allowedRoles || isRoleAllowed(user.role, allowedRoles);
  const permissionAllowed = !permission || hasPermission(user.role, permission);

  if (!roleAllowed || !permissionAllowed) {
    return <Navigate to="/403" replace />;
  }

  return children;
}
