# BharatEd ERP — India-Wide Multi-Tenant School Management Web ERP

An enterprise-grade, frontend-only **School Management ERP SaaS Web Application** designed for Indian private schools, government schools, single-branch institutions, and multi-branch school groups.

> **Demo Mode Notice:** This repository implements the complete Web ERP frontend with local Zustand state, persistent demo login (`localStorage`), and realistic India-wide mock datasets. Authentication, RBAC route/action guards, online payment gateways, SMS/WhatsApp/Email messaging, and Transport GPS telemetry are UI-level simulations ready to connect to backend REST APIs.

---

## 1. Tech Stack

- **UI Framework:** React 19 + TypeScript + Vite
- **Styling & Components:** Tailwind CSS v4, Shadcn-inspired UI component kit (`src/erp/components/ui/`), Lucide React icons
- **Tables:** TanStack Table (`@tanstack/react-table`) with search, sorting, pagination, column visibility toggles, empty states, and skeletons
- **Forms & Validation:** React Hook Form + Zod (`@hookform/resolvers`)
- **State & Server Cache Architecture:** Zustand (`src/erp/store/useErpStore.ts`) + TanStack Query (`@tanstack/react-query`)
- **Charts & Dates:** Recharts, Day.js
- **Notifications:** Sonner

---

## 2. Four Role-Based Portals & Centralized RBAC

Access control is centrally managed in `src/erp/config/permissions.tsx` via:
- `hasRole(userRole, allowedRoles)`
- `hasPermission(userRole, permission)`
- `canAccessRoute(userRole, route)`
- `isValidRoute(route)`
- `<PermissionGuard permission="..." fallback={...}>`

Unauthorized routes render a dedicated **403 Unauthorized** screen; unknown routes render **404 Not Found**.

| Role | Scope | Key Modules |
| :--- | :--- | :--- |
| **Super Admin** (`SUPER_ADMIN`) | Platform owner across all tenant schools | Global Dashboard, Schools, Registration Approvals, Subscription Plans, Active Subscriptions, Revenue Analytics, Boards, States/Cities, Languages, System Modules, Support Tickets, Audit Logs, Platform Settings |
| **School Admin** (`SCHOOL_ADMIN`) | Full operations for assigned tenant school & branches | School Dashboard, Profile/Branches, Admissions Pipeline, 10-Tab Student Directory + CSV Import + ID Cards, Teachers, Staff/HR & Payroll, Academics & Calendar, CBSE/RBSE Board Engine, Attendance, Timetable (conflict detection), Exams & Results, Fees & Finance, Transport, Library, Inventory, Communication, Certificates, Reports, Settings |
| **Principal** (`PRINCIPAL`) | Academic & operational supervision (no unrestricted fee mutation) | Principal Dashboard, Academic Overview, Attendance Supervision, Exam Supervision, Teacher Performance, Leave Approvals, Result Approvals, Student Progress, Parent Complaints, Timetable Overview, Board Rules (read/review), Announcements, Academic Reports |
| **Accountant** (`ACCOUNTANT`) | Financial operations (scoped to finance routes only) | Accountant Dashboard, Fee Overview, Fee Structures, Fee Collection + Printable INR Receipt, Payment History, Pending & Overdue Fees, Receipts Register, Discounts & Scholarships, Expense Tracking, Refund Requests, Financial Reports |

### Demo Login Access
On the login screen, sign in with any valid email/password or click one of the **1-Click Demo Role** buttons (`Super Admin`, `School Admin`, `Principal`, `Accountant`). Active sessions persist in `localStorage` (`bharated_erp_demo_session_v1`) across page refreshes until you click **Logout**.

---

## 3. Configurable Versioned Board Engine (CBSE, RBSE & More)

Located in `src/erp/modules/academics/AcademicsBoardModule.tsx`, the Board Configuration Engine ships with pre-configured templates including:
- **CBSE (Central Board of Secondary Education)** — 8-point grading (`A1`–`E`), CCE/Term assessments, 33% pass criteria
- **RBSE (Board of Secondary Education, Rajasthan)** — Division & Grade system (`A+`–`D`), 36% pass criteria, Hindi/English medium rules
- **ICSE/CISCE**, **IB**, **Cambridge/IGCSE**, and extensible Indian State Boards

Each configuration supports:
- Version numbering (e.g., `v2.0`, `v1.0`) and `effectiveFrom` dates
- Locked historical snapshots (read-only protection for past sessions)
- **Clone New Version** workflow to evolve grading scales, weightages, or pass marks without corrupting past report cards

---

## 4. Local Development & Build

```bash
# Install dependencies
npm install

# Run development server (port 3000)
npm run dev

# Type-check TypeScript
npm run lint

# Build production bundle
npm run build
```

---

## 5. Vercel Demo Deployment

1. Import `ArjunJatav/school-management` as a new Vercel project.
2. Keep the Vite framework preset and the configured build command/output directory (`npm run build` / `dist`).
3. Deploy and share the generated URL.

The demo does not require environment variables. Login, OTP, and role selection are simulated in the frontend. Changes are saved in each visitor's browser storage, so users do not share data across browsers or devices. This deployment is for testing the UI only; do not enter real student or staff data.

---

## 6. Backend API Integration Guide

All domain data operations are routed through async service abstractions in `src/erp/services/erpService.ts` so UI modules never import raw mock arrays directly. To connect a live backend (e.g., NestJS, Express, or Next.js API routes + PostgreSQL/Prisma):

1. Replace the local store reads/mutations inside `src/erp/services/erpService.ts` with authenticated HTTP client calls (`fetch` / `axios`) passing the tenant header (`X-School-Id`, `X-Branch-Id`) and JWT/session cookie.
2. Wrap service methods in TanStack Query `useQuery` / `useMutation` hooks (the `QueryClientProvider` is already configured in `src/main.tsx`).
3. Enforce every `Permission` defined in `src/erp/config/permissions.tsx` on your backend API middleware in addition to frontend route guards.

### Recommended REST Endpoint Mapping

| Frontend Service (`src/erp/services/erpService.ts`) | Target Backend Endpoints |
| :--- | :--- |
| `StudentService` | `GET /api/v1/schools/:schoolId/students`, `POST /api/v1/schools/:schoolId/students`, `POST /api/v1/schools/:schoolId/students/bulk-import`, `PATCH /api/v1/students/:id` |
| `AdmissionService` | `GET /api/v1/schools/:schoolId/admissions`, `POST /api/v1/schools/:schoolId/admissions`, `PATCH /api/v1/admissions/:id/status` (supports `rejectionReason`) |
| `FeeService` | `GET /api/v1/schools/:schoolId/fee-structures`, `GET /api/v1/schools/:schoolId/student-fees`, `POST /api/v1/schools/:schoolId/fee-collections`, `GET /api/v1/schools/:schoolId/expenses`, `GET /api/v1/schools/:schoolId/refunds`, `GET /api/v1/schools/:schoolId/finance/analytics` |
| `AcademicService` | `GET /api/v1/schools/:schoolId/board-configs`, `POST /api/v1/schools/:schoolId/board-configs/:id/clone`, `PUT /api/v1/schools/:schoolId/attendance`, `GET/POST /api/v1/schools/:schoolId/timetable`, `GET/POST /api/v1/schools/:schoolId/exams`, `PUT /api/v1/exams/:examId/marks` |
| `StaffService` | `GET/POST /api/v1/schools/:schoolId/staff`, `GET /api/v1/schools/:schoolId/leaves`, `PATCH /api/v1/leaves/:id`, `GET/PATCH /api/v1/schools/:schoolId/complaints` |
| `SuperAdminService` | `GET/POST /api/v1/platform/schools`, `PATCH /api/v1/platform/schools/:id/status`, `GET/POST /api/v1/platform/plans`, `GET /api/v1/platform/analytics/revenue`, `GET /api/v1/platform/audit-logs`, `GET /api/v1/platform/tickets` |
