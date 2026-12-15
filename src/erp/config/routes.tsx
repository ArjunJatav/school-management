import React, { lazy } from 'react';
import type { ErpRoute } from '../types';

/**
 * Route-Level Code Splitting
 * --------------------------
 * Each ERP domain workspace is split into its own Vite chunk so the initial
 * bundle stays lean and role portals only download the modules they use.
 */
const SuperAdminWorkspace = lazy(() =>
  import('../modules/super-admin/SuperAdminWorkspace').then((m) => ({
    default: m.SuperAdminWorkspace,
  }))
);

const SchoolAdminDashboard = lazy(() =>
  import('../modules/dashboards/RoleDashboards').then((m) => ({
    default: m.SchoolAdminDashboard,
  }))
);

const PrincipalDashboard = lazy(() =>
  import('../modules/dashboards/RoleDashboards').then((m) => ({
    default: m.PrincipalDashboard,
  }))
);

const AccountantDashboard = lazy(() =>
  import('../modules/dashboards/RoleDashboards').then((m) => ({
    default: m.AccountantDashboard,
  }))
);

const StudentsAdmissionsModule = lazy(() =>
  import('../modules/students/StudentsAdmissionsModule').then((m) => ({
    default: m.StudentsAdmissionsModule,
  }))
);

const AcademicsBoardModule = lazy(() =>
  import('../modules/academics/AcademicsBoardModule').then((m) => ({
    default: m.AcademicsBoardModule,
  }))
);

const FinanceModule = lazy(() =>
  import('../modules/finance/FinanceModule').then((m) => ({
    default: m.FinanceModule,
  }))
);

const OperationsModule = lazy(() =>
  import('../modules/operations/OperationsModule').then((m) => ({
    default: m.OperationsModule,
  }))
);

const ReportsSettingsModule = lazy(() =>
  import('../modules/reports/ReportsSettingsModule').then((m) => ({
    default: m.ReportsSettingsModule,
  }))
);

type RouteRenderer = () => React.ReactElement;

const renderSuperAdmin = (route: ErpRoute): RouteRenderer => () => (
  <SuperAdminWorkspace route={route} />
);
const renderStudents = (route: ErpRoute): RouteRenderer => () => (
  <StudentsAdmissionsModule route={route} />
);
const renderAcademics = (route: ErpRoute): RouteRenderer => () => (
  <AcademicsBoardModule route={route} />
);
const renderFinance = (route: ErpRoute): RouteRenderer => () => <FinanceModule route={route} />;
const renderOperations = (route: ErpRoute): RouteRenderer => () => (
  <OperationsModule route={route} />
);
const renderReports = (route: ErpRoute): RouteRenderer => () => (
  <ReportsSettingsModule route={route} />
);

/**
 * Exhaustive Declarative Route Registry
 * -------------------------------------
 * TypeScript enforces at compile time that every `ErpRoute` union member
 * maps to a valid lazy-loaded renderer—no forgotten branches or catch-all bugs.
 */
export const ERP_ROUTE_REGISTRY: Readonly<Record<ErpRoute, RouteRenderer>> = {
  // Super Admin Portal (13 screens)
  'sa-dashboard': renderSuperAdmin('sa-dashboard'),
  'sa-schools': renderSuperAdmin('sa-schools'),
  'sa-approvals': renderSuperAdmin('sa-approvals'),
  'sa-plans': renderSuperAdmin('sa-plans'),
  'sa-subscriptions': renderSuperAdmin('sa-subscriptions'),
  'sa-revenue': renderSuperAdmin('sa-revenue'),
  'sa-boards': renderSuperAdmin('sa-boards'),
  'sa-states': renderSuperAdmin('sa-states'),
  'sa-languages': renderSuperAdmin('sa-languages'),
  'sa-modules': renderSuperAdmin('sa-modules'),
  'sa-tickets': renderSuperAdmin('sa-tickets'),
  'sa-audit': renderSuperAdmin('sa-audit'),
  'sa-settings': renderSuperAdmin('sa-settings'),

  // Role Dashboards
  'admin-dashboard': () => <SchoolAdminDashboard />,
  'principal-dashboard': () => <PrincipalDashboard />,
  'accountant-dashboard': () => <AccountantDashboard />,

  // School Profile, Admissions, Students (10-Tab Profile), Certificates
  'school-profile': renderStudents('school-profile'),
  admissions: renderStudents('admissions'),
  students: renderStudents('students'),
  'principal-progress': renderStudents('principal-progress'),
  certificates: renderStudents('certificates'),

  // Academics, Versioned CBSE/RBSE Board Engine, Attendance, Timetable, Exams & Results
  academics: renderAcademics('academics'),
  'board-engine': renderAcademics('board-engine'),
  attendance: renderAcademics('attendance'),
  timetable: renderAcademics('timetable'),
  examinations: renderAcademics('examinations'),
  results: renderAcademics('results'),
  'principal-academics': renderAcademics('principal-academics'),
  'principal-attendance': renderAcademics('principal-attendance'),
  'principal-exams': renderAcademics('principal-exams'),
  'principal-results': renderAcademics('principal-results'),

  // Finance & Accountant Portal (12 screens)
  fees: renderFinance('fees'),
  'acc-overview': renderFinance('acc-overview'),
  'acc-structures': renderFinance('acc-structures'),
  'acc-collection': renderFinance('acc-collection'),
  'acc-payments': renderFinance('acc-payments'),
  'acc-pending': renderFinance('acc-pending'),
  'acc-discounts': renderFinance('acc-discounts'),
  'acc-scholarships': renderFinance('acc-scholarships'),
  'acc-expenses': renderFinance('acc-expenses'),
  'acc-refunds': renderFinance('acc-refunds'),
  'acc-reports': renderFinance('acc-reports'),
  'acc-receipts': renderFinance('acc-receipts'),

  // Staff, Teachers, Leaves, Complaints, Transport, Library, Inventory, Communication
  teachers: renderOperations('teachers'),
  staff: renderOperations('staff'),
  'principal-teachers': renderOperations('principal-teachers'),
  'principal-leaves': renderOperations('principal-leaves'),
  'principal-complaints': renderOperations('principal-complaints'),
  transport: renderOperations('transport'),
  library: renderOperations('library'),
  inventory: renderOperations('inventory'),
  communication: renderOperations('communication'),

  // Reports & School Settings
  reports: renderReports('reports'),
  'principal-reports': renderReports('principal-reports'),
  settings: renderReports('settings'),
};

export function renderErpRoute(route: ErpRoute): React.ReactElement {
  return ERP_ROUTE_REGISTRY[route]();
}
