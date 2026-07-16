import type { Permission, UserRole } from "../types/domain";

export const rolePermissions: Record<UserRole, readonly Permission[]> = {
  lecturer: [
    "availability:read-own",
    "availability:write-own",
    "invitation:respond-own",
    "schedule:read-own",
  ],
  coordinator: [
    "request:create",
    "request:read-all",
    "request:resolve",
    "request:approve",
    "relaxation:apply",
    "override:create",
    "audit:read",
  ],
  admin: [
    "user:read",
    "user:manage",
    "settings:read",
    "settings:manage",
    "audit:read",
  ],
};

export const roleHomeRoutes: Record<UserRole, string> = {
  lecturer: "/lecturer/dashboard",
  coordinator: "/coordinator/dashboard",
  admin: "/admin/dashboard",
};

export function hasPermission(
  role: UserRole,
  permission: Permission,
): boolean {
  return rolePermissions[role].includes(permission);
}

export function isRoleAllowed(
  role: UserRole,
  allowedRoles: readonly UserRole[],
): boolean {
  return allowedRoles.includes(role);
}
