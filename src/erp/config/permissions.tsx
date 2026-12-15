import React from 'react';
import type { AuthUser, ErpRoute, UserRole } from '../types';
import { createForbiddenError } from '../lib/errors';
import { assertNever } from '../lib/utils';

export type Permission =
  | 'platform.manage'
  | 'students.view'
  | 'students.create'
  | 'students.update'
  | 'students.delete'
  | 'admissions.view'
  | 'admissions.create'
  | 'admissions.approve'
  | 'academics.view'
  | 'academics.manage'
  | 'boards.view'
  | 'boards.manage'
  | 'attendance.view'
  | 'attendance.manage'
  | 'timetable.view'
  | 'timetable.manage'
  | 'examinations.view'
  | 'examinations.manage'
  | 'results.view'
  | 'results.approve'
  | 'fees.view'
  | 'fees.structures'
  | 'fees.collect'
  | 'fees.refund'
  | 'expenses.manage'
  | 'staff.view'
  | 'staff.manage'
  | 'leaves.approve'
  | 'complaints.manage'
  | 'transport.manage'
  | 'library.manage'
  | 'inventory.manage'
  | 'communication.manage'
  | 'certificates.manage'
  | 'reports.view'
  | 'settings.manage';

export const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
  SUPER_ADMIN: ['platform.manage', 'reports.view', 'settings.manage'],
  SCHOOL_ADMIN: [
    'students.view',
    'students.create',
    'students.update',
    'students.delete',
    'admissions.view',
    'admissions.create',
    'admissions.approve',
    'academics.view',
    'academics.manage',
    'boards.view',
    'boards.manage',
    'attendance.view',
    'attendance.manage',
    'timetable.view',
    'timetable.manage',
    'examinations.view',
    'examinations.manage',
    'results.view',
    'fees.view',
    'fees.structures',
    'fees.collect',
    'staff.view',
    'staff.manage',
    'transport.manage',
    'library.manage',
    'inventory.manage',
    'communication.manage',
    'certificates.manage',
    'reports.view',
    'settings.manage',
  ],
  PRINCIPAL: [
    'students.view',
    'academics.view',
    'boards.view',
    'boards.manage',
    'attendance.view',
    'timetable.view',
    'examinations.view',
    'results.view',
    'results.approve',
    'staff.view',
    'leaves.approve',
    'complaints.manage',
    'communication.manage',
    'reports.view',
  ],
  ACCOUNTANT: [
    'fees.view',
    'fees.structures',
    'fees.collect',
    'fees.refund',
    'expenses.manage',
    'reports.view',
  ],
} as const;

/** Pre-indexed O(1) permission sets per role */
const ROLE_PERMISSION_SETS: Readonly<Record<UserRole, ReadonlySet<Permission>>> = {
  SUPER_ADMIN: new Set(ROLE_PERMISSIONS.SUPER_ADMIN),
  SCHOOL_ADMIN: new Set(ROLE_PERMISSIONS.SCHOOL_ADMIN),
  PRINCIPAL: new Set(ROLE_PERMISSIONS.PRINCIPAL),
  ACCOUNTANT: new Set(ROLE_PERMISSIONS.ACCOUNTANT),
};

export const ROUTE_REQUIRED_PERMISSION: Readonly<Record<ErpRoute, Permission>> = {
  // Super Admin
  'sa-dashboard': 'platform.manage',
  'sa-schools': 'platform.manage',
  'sa-approvals': 'platform.manage',
  'sa-plans': 'platform.manage',
  'sa-subscriptions': 'platform.manage',
  'sa-revenue': 'platform.manage',
  'sa-boards': 'platform.manage',
  'sa-states': 'platform.manage',
  'sa-languages': 'platform.manage',
  'sa-modules': 'platform.manage',
  'sa-tickets': 'platform.manage',
  'sa-audit': 'platform.manage',
  'sa-settings': 'platform.manage',
  // School Admin
  'admin-dashboard': 'academics.manage',
  'school-profile': 'settings.manage',
  admissions: 'admissions.view',
  students: 'students.view',
  teachers: 'staff.manage',
  staff: 'staff.manage',
  academics: 'academics.manage',
  'board-engine': 'boards.view',
  attendance: 'attendance.manage',
  timetable: 'timetable.view',
  examinations: 'examinations.manage',
  results: 'results.view',
  fees: 'fees.view',
  transport: 'transport.manage',
  library: 'library.manage',
  inventory: 'inventory.manage',
  communication: 'communication.manage',
  certificates: 'certificates.manage',
  reports: 'reports.view',
  settings: 'settings.manage',
  // Principal
  'principal-dashboard': 'results.approve',
  'principal-academics': 'academics.view',
  'principal-attendance': 'attendance.view',
  'principal-exams': 'examinations.view',
  'principal-teachers': 'staff.view',
  'principal-leaves': 'leaves.approve',
  'principal-results': 'results.approve',
  'principal-progress': 'students.view',
  'principal-complaints': 'complaints.manage',
  'principal-reports': 'reports.view',
  // Accountant
  'accountant-dashboard': 'fees.collect',
  'acc-overview': 'fees.view',
  'acc-structures': 'fees.structures',
  'acc-collection': 'fees.collect',
  'acc-payments': 'fees.view',
  'acc-pending': 'fees.view',
  'acc-discounts': 'fees.structures',
  'acc-scholarships': 'fees.structures',
  'acc-expenses': 'expenses.manage',
  'acc-refunds': 'fees.refund',
  'acc-reports': 'fees.view',
  'acc-receipts': 'fees.view',
} as const;

export const ALL_VALID_ROUTES: ReadonlySet<string> = new Set<string>(
  Object.keys(ROUTE_REQUIRED_PERMISSION)
);

export function isValidRoute(route: string): route is ErpRoute {
  return ALL_VALID_ROUTES.has(route);
}

export function defaultRouteForRole(role: UserRole): ErpRoute {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'sa-dashboard';
    case 'SCHOOL_ADMIN':
      return 'admin-dashboard';
    case 'PRINCIPAL':
      return 'principal-dashboard';
    case 'ACCOUNTANT':
      return 'accountant-dashboard';
    default:
      return assertNever(role, 'Unhandled ERP role');
  }
}

export function hasRole(user: AuthUser | null, roles: UserRole | readonly UserRole[]): boolean {
  if (!user) return false;
  return Array.isArray(roles) ? roles.includes(user.role) : user.role === roles;
}

export function hasPermission(user: AuthUser | null, permission: Permission): boolean {
  if (!user) return false;
  return ROLE_PERMISSION_SETS[user.role]?.has(permission) ?? false;
}

export function assertPermission(user: AuthUser | null, permission: Permission): void {
  if (!hasPermission(user, permission)) {
    throw createForbiddenError(permission);
  }
}

export function canRoleAccessRoute(role: UserRole, route: string): boolean {
  if (!isValidRoute(route)) return false;

  // Strict portal isolation boundaries
  if (route.startsWith('sa-') && role !== 'SUPER_ADMIN') return false;
  if ((route.startsWith('acc-') || route === 'accountant-dashboard') && role !== 'ACCOUNTANT') {
    return false;
  }
  if (route.startsWith('principal-') && role !== 'PRINCIPAL') return false;
  if (route === 'admin-dashboard' && role !== 'SCHOOL_ADMIN') return false;
  if (
    role === 'ACCOUNTANT' &&
    !route.startsWith('acc-') &&
    route !== 'accountant-dashboard'
  ) {
    return false;
  }
  if (
    role === 'PRINCIPAL' &&
    !route.startsWith('principal-') &&
    route !== 'timetable' &&
    route !== 'communication' &&
    route !== 'board-engine'
  ) {
    return false;
  }
  if (role === 'SUPER_ADMIN' && !route.startsWith('sa-')) {
    return false;
  }

  const required = ROUTE_REQUIRED_PERMISSION[route];
  return ROLE_PERMISSION_SETS[role].has(required);
}

export function canAccessRoute(user: AuthUser | null, route: string): boolean {
  if (!user) return false;
  return canRoleAccessRoute(user.role, route);
}

/**
 * Single-source-of-truth route list per role derived directly from `canRoleAccessRoute`.
 */
export const ROLE_ALLOWED_ROUTES: Readonly<Record<UserRole, readonly ErpRoute[]>> = {
  SUPER_ADMIN: (Object.keys(ROUTE_REQUIRED_PERMISSION) as ErpRoute[]).filter((r) =>
    canRoleAccessRoute('SUPER_ADMIN', r)
  ),
  SCHOOL_ADMIN: (Object.keys(ROUTE_REQUIRED_PERMISSION) as ErpRoute[]).filter((r) =>
    canRoleAccessRoute('SCHOOL_ADMIN', r)
  ),
  PRINCIPAL: (Object.keys(ROUTE_REQUIRED_PERMISSION) as ErpRoute[]).filter((r) =>
    canRoleAccessRoute('PRINCIPAL', r)
  ),
  ACCOUNTANT: (Object.keys(ROUTE_REQUIRED_PERMISSION) as ErpRoute[]).filter((r) =>
    canRoleAccessRoute('ACCOUNTANT', r)
  ),
};

export interface PermissionGuardProps {
  user: AuthUser | null;
  permission?: Permission;
  roles?: UserRole | readonly UserRole[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGuard({
  user,
  permission,
  roles,
  fallback = null,
  children,
}: PermissionGuardProps): React.ReactElement | null {
  if (roles && !hasRole(user, roles)) return <>{fallback}</>;
  if (permission && !hasPermission(user, permission)) return <>{fallback}</>;
  return <>{children}</>;
}
