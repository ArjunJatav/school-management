import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Download,
  FileSpreadsheet,
  Lock,
  Palette,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { AcademicService, FeeService } from '../../services/erpService';
import type { ErpRoute } from '../../types';
import {
  Button,
  Card,
  DemoNotice,
  FieldLabel,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  StatusText,
} from '../../components/ui';
import { exportToCsv, formatINR } from '../../lib/utils';
import { matchesSchoolScope } from '../../lib/schoolScope';

export function ReportsSettingsModule({ route }: { route: ErpRoute }) {
  if (route === 'settings') return <SchoolSettingsView />;
  return <ReportsHubView isPrincipal={route === 'principal-reports'} />;
}

/* ============================================================================
 * MODULE 15: REPORTS & ANALYTICS HUB (9 REPORT CATEGORIES + CSV & PRINT PDF)
 * ========================================================================== */
function ReportsHubView({ isPrincipal }: { isPrincipal: boolean }) {
  const {
    schools,
    students,
    staff,
    transactions,
    results,
    routes,
    activeSchoolId,
    activeBranchId,
    academicSession,
  } = useErpShallow((s) => ({
    schools: s.schools,
    students: s.students,
    staff: s.staff,
    transactions: s.transactions,
    results: s.results,
    routes: s.routes,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const scope = { schoolId: activeSchoolId, branchId: activeBranchId, academicSession };
  const schoolStudents = students.filter((s) => matchesSchoolScope(s, scope));
  const schoolStaff = staff.filter((s) => matchesSchoolScope(s, scope));
  const schoolTxns = transactions.filter((t) => matchesSchoolScope(t, scope));
  const schoolResults = results.filter((r) => matchesSchoolScope(r, scope));
  const schoolRoutes = routes.filter((r) => matchesSchoolScope(r, scope));

  const [selectedReport, setSelectedReport] = useState<
    'students' | 'attendance' | 'academic' | 'exams' | 'collection' | 'outstanding' | 'staff' | 'transport' | 'performance'
  >('students');

  const catalog = [
    {
      id: 'students' as const,
      title: 'Student Enrollment & Demographic Report',
      metric: `${schoolStudents.length} records`,
      exportCsv: () =>
        exportToCsv(
          'student_enrollment_report.csv',
          ['Admission No', 'Name', 'Class', 'Section', 'Stream', 'Status'],
          schoolStudents.map((s) => [s.admissionNo, s.fullName, s.className, s.section, s.stream, s.status])
        ),
    },
    {
      id: 'attendance' as const,
      title: 'Attendance Compliance Report',
      metric: `${Math.round(
        schoolStudents.reduce((a, b) => a + b.attendancePercent, 0) / Math.max(1, schoolStudents.length)
      )}% avg`,
      exportCsv: () =>
        exportToCsv(
          'attendance_compliance_report.csv',
          ['Admission No', 'Student', 'Class', 'Attendance %'],
          schoolStudents.map((s) => [s.admissionNo, s.fullName, `${s.className}-${s.section}`, s.attendancePercent])
        ),
    },
    {
      id: 'academic' as const,
      title: 'Academic Progress & Class-Wise Analytics',
      metric: `${school.boardName} norms`,
      exportCsv: () =>
        exportToCsv(
          'academic_progress_report.csv',
          ['Student', 'Class', 'Stream', 'Academic Avg %', 'Status'],
          schoolStudents.map((s) => [s.fullName, s.className, s.stream, s.overallPercent, s.status])
        ),
    },
    {
      id: 'exams' as const,
      title: 'Examination & Board Grade Distribution',
      metric: `${schoolResults.length} scorecards`,
      exportCsv: () =>
        exportToCsv(
          'exam_results_report.csv',
          ['Exam', 'Student', 'Class', 'Obtained', 'Max', 'Percentage', 'Grade', 'Approval'],
          schoolResults.map((r) => [
            r.examName,
            r.studentName,
            `${r.className}-${r.section}`,
            r.totalObtained,
            r.totalMax,
            r.percentage,
            r.grade,
            r.approvalStatus,
          ])
        ),
    },
    {
      id: 'collection' as const,
      title: 'Fee Collection Ledger (Daily / Monthly)',
      metric: formatINR(schoolTxns.filter((t) => t.status === 'Paid').reduce((a, b) => a + b.netPaidInr, 0)),
      exportCsv: () =>
        exportToCsv(
          'fee_collection_report.csv',
          ['Receipt', 'Student', 'Fee Head', 'Net Paid INR', 'Mode', 'Date'],
          schoolTxns
            .filter((t) => t.status === 'Paid')
            .map((t) => [t.receiptNo, t.studentName, t.feeHead, t.netPaidInr, t.mode, t.date])
        ),
    },
    {
      id: 'outstanding' as const,
      title: 'Outstanding & Overdue Fee Balances',
      metric: formatINR(
        schoolTxns
          .filter((t) => t.status === 'Pending' || t.status === 'Overdue')
          .reduce((a, b) => a + b.amountInr + b.lateFeeInr, 0)
      ),
      exportCsv: () =>
        exportToCsv(
          'outstanding_fees_report.csv',
          ['Receipt', 'Student', 'Class', 'Fee Head', 'Due INR', 'Status'],
          schoolTxns
            .filter((t) => t.status === 'Pending' || t.status === 'Overdue')
            .map((t) => [t.receiptNo, t.studentName, t.className, t.feeHead, t.amountInr + t.lateFeeInr, t.status])
        ),
    },
    {
      id: 'staff' as const,
      title: 'Faculty & Staff Payroll / Attendance',
      metric: `${schoolStaff.length} staff`,
      exportCsv: () =>
        exportToCsv(
          'staff_payroll_report.csv',
          ['Emp Code', 'Name', 'Department', 'Designation', 'Salary INR', 'Attendance %', 'Performance %'],
          schoolStaff.map((s) => [
            s.employeeCode,
            s.fullName,
            s.department,
            s.designation,
            s.monthlySalaryInr,
            s.attendancePercent,
            s.performanceScore,
          ])
        ),
    },
    {
      id: 'transport' as const,
      title: 'Transport Fleet & Route Utilization',
      metric: `${schoolRoutes.length} routes`,
      exportCsv: () =>
        exportToCsv(
          'transport_routes_report.csv',
          ['Code', 'Route Name', 'Bus No', 'Driver', 'Assigned', 'Capacity', 'Monthly Fee INR'],
          schoolRoutes.map((r) => [
            r.routeCode,
            r.routeName,
            r.busNumber,
            r.driverName,
            r.assignedStudents,
            r.capacity,
            r.monthlyFeeInr,
          ])
        ),
    },
    {
      id: 'performance' as const,
      title: 'Executive School Performance Scorecard',
      metric: `Session ${academicSession}`,
      exportCsv: () =>
        exportToCsv(
          'school_executive_scorecard.csv',
          ['School', 'Board', 'State', 'Total Students', 'Total Staff', 'Session'],
          [[school.name, school.boardName, school.state, school.studentCount, school.staffCount, academicSession]]
        ),
    },
  ];

  const active = catalog.find((c) => c.id === selectedReport) || catalog[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isPrincipal ? 'Principal Executive Reports' : 'School Reports & Analytics Center'}
        subtitle={`Download CSV/Excel datasets or print PDF summaries for ${school.name} (${academicSession})`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                active.exportCsv();
                toast.success(`Exported ${active.title} (CSV)`);
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV / Excel</span>
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {catalog.map((item) => {
          const isSelected = item.id === selectedReport;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedReport(item.id)}
              className={`text-left p-4 rounded-lg border transition-colors cursor-pointer bg-white dark:bg-slate-900 ${
                isSelected
                  ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/15'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <FileSpreadsheet
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isSelected ? 'text-[#4F46E5]' : 'text-slate-400'
                  }`}
                />
                <span className="font-mono text-xs text-slate-500 tabular-nums">{item.metric}</span>
              </div>
              <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                {item.title}
              </p>
            </button>
          );
        })}
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Visual Preview — {active.title}
            </h3>
            <p className="text-xs text-slate-500">
              Live analytical trend for {school.name} · Session {academicSession}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              active.exportCsv();
              toast.success('CSV report downloaded');
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </Button>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {selectedReport === 'collection' || selectedReport === 'outstanding' ? (
              <AreaChart data={FeeService.getMonthlyCollectionSeries()}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [`₹${num.toFixed(1)} L`, 'INR'];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="collected"
                  stroke="#4F46E5"
                  fill="#4F46E5"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
              </AreaChart>
            ) : (
              <AreaChart data={AcademicService.getAttendanceWeeklySeries()}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis domain={[70, 100]} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [`${num}%`, 'Rate'];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="students"
                  name="Students %"
                  stroke="#4F46E5"
                  fill="#4F46E5"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="staff"
                  name="Staff %"
                  stroke="#16A34A"
                  fill="#16A34A"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

/* ============================================================================
 * MODULE 16: SETTINGS & CONFIGURATION
 * ========================================================================== */
function SchoolSettingsView() {
  const {
    schools,
    languages,
    moduleFlags,
    activeSchoolId,
    language,
    setLanguage,
    setRoute,
    updateSchoolProfile,
    toggleTheme,
    theme,
  } = useErpShallow((s) => ({
    schools: s.schools,
    languages: s.languages,
    moduleFlags: s.moduleFlags,
    activeSchoolId: s.activeSchoolId,
    language: s.language,
    setLanguage: s.setLanguage,
    setRoute: s.setRoute,
    updateSchoolProfile: s.updateSchoolProfile,
    toggleTheme: s.toggleTheme,
    theme: s.theme,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const [tab, setTab] = useState<'general' | 'roles' | 'notifications' | 'payments' | 'branding'>('general');
  const [brandColor, setBrandColor] = useState(school.brandColor || '#4F46E5');
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [waEnabled, setWaEnabled] = useState(true);
  const [twoFaRequired, setTwoFaRequired] = useState(true);

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Settings & Workspace Configuration"
        subtitle={`${school.name} · Academic, Language, Role Permissions, Notifications, Branding & Security`}
        actions={
          <Button variant="outline" onClick={() => setRoute('board-engine')}>
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Open Board Engine</span>
          </Button>
        }
      />

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'General & Language' },
          { id: 'roles', label: 'Users & Permissions' },
          { id: 'notifications', label: 'Notifications' },
          { id: 'payments', label: 'Payment Gateway (Demo)' },
          { id: 'branding', label: 'Branding & Security' },
        ]}
      />

      {tab === 'general' && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Active School Tenant</FieldLabel>
              <Input value={school.name} disabled />
            </div>
            <div>
              <FieldLabel>Affiliated Board & State</FieldLabel>
              <Input value={`${school.boardName} · ${school.state}`} disabled />
            </div>
            <div>
              <FieldLabel>Default Portal Language</FieldLabel>
              <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {languages
                  .filter((l) => l.enabled)
                  .map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Interface Theme</FieldLabel>
              <div className="flex items-center gap-3 pt-1">
                <Button variant="outline" size="sm" onClick={toggleTheme}>
                  Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
                </Button>
                <span className="text-xs text-slate-500">Current: {theme}</span>
              </div>
            </div>
          </div>
          <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button onClick={() => toast.success('Workspace preferences saved')}>Save Preferences</Button>
          </div>
        </Card>
      )}

      {tab === 'roles' && (
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#4F46E5]" />
                <span>Role-Based Module Access Matrix</span>
              </h3>
              <p className="text-xs text-slate-500">
                Strict frontend route & module guards enforced per authenticated ERP role
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500">
                  <th className="py-3 px-5">ERP Module</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Allowed Roles</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {moduleFlags.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900 dark:text-white">{m.name}</p>
                      <p className="text-slate-500">{m.description}</p>
                    </td>
                    <td className="py-3 px-4">{m.category}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {m.allowedRoles.join(' · ')}
                    </td>
                    <td className="py-3 px-5">
                      <StatusText status={m.enabledGlobally ? 'Active' : 'Suspended'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'notifications' && (
        <Card className="p-6 space-y-4">
          <DemoNotice>
            Notification switches configure demo dispatch templates in the frontend ERP. Connect an SMS/WhatsApp provider (e.g., MSG91 / Gupshup) during backend integration.
          </DemoNotice>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <label className="py-3.5 flex items-center justify-between cursor-pointer">
              <div>
                <p className="font-medium text-slate-900 dark:text-white">Absentee SMS Alerts (DLT India Ready)</p>
                <p className="text-slate-500">Notify parents automatically when a student is marked Absent</p>
              </div>
              <input
                type="checkbox"
                checked={smsEnabled}
                onChange={(e) => setSmsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#4F46E5]"
              />
            </label>
            <label className="py-3.5 flex items-center justify-between cursor-pointer">
              <div>
                <p className="font-medium text-slate-900 dark:text-white">WhatsApp Fee Receipts & Circulars</p>
                <p className="text-slate-500">Deliver printable fee receipt links and school circulars via WhatsApp</p>
              </div>
              <input
                type="checkbox"
                checked={waEnabled}
                onChange={(e) => setWaEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#4F46E5]"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => toast.success('Notification rules updated')}>Save Notification Rules</Button>
          </div>
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="p-6 space-y-4">
          <DemoNotice>
            <strong>Sandbox / Demo Mode Only:</strong> Payment gateway credentials are not stored or transmitted from this frontend-only build. Use backend environment variables in production.
          </DemoNotice>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Preferred Indian Gateway (UI Preset)</FieldLabel>
              <Select defaultValue="razorpay">
                <option value="razorpay">Razorpay Education (UPI + Cards + NetBanking)</option>
                <option value="cashfree">Cashfree Payments</option>
                <option value="payu">PayU India</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Settlement Mode</FieldLabel>
              <Input value="T+1 School Trust Bank Account (Demo)" disabled />
            </div>
          </div>
        </Card>
      )}

      {tab === 'branding' && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Institutional Accent Color</FieldLabel>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-14 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
                />
                <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="font-mono" />
              </div>
            </div>
            <div className="flex items-end">
              <Button
                variant="outline"
                onClick={() => {
                  updateSchoolProfile(school.id, { brandColor });
                  toast.success('School branding accent saved');
                }}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Apply Branding</span>
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#4F46E5]" />
              <span>Security & Session Controls</span>
            </h4>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-600 dark:text-slate-300">
                Require 6-digit OTP verification for Admin & Accountant sign-in
              </span>
              <input
                type="checkbox"
                checked={twoFaRequired}
                onChange={(e) => setTwoFaRequired(e.target.checked)}
                className="w-4 h-4 accent-[#4F46E5]"
              />
            </label>
            <div className="flex justify-end">
              <Button onClick={() => toast.success('Security policy updated')}>
                <Check className="w-3.5 h-3.5" />
                <span>Save Security Settings</span>
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
