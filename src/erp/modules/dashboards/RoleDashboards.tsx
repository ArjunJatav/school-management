import React from 'react';
import dayjs from 'dayjs';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Check, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { AcademicService, FeeService } from '../../services/erpService';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { formatDate, formatINR } from '../../lib/utils';
import { matchesSchoolScope } from '../../lib/schoolScope';
import { Button, Card, PageHeader, StatCard, StatusText } from '../../components/ui';

export function SchoolAdminDashboard() {
  const {
    activeSchoolId,
    activeBranchId,
    academicSession,
    schools,
    students,
    admissions,
    transactions,
    events,
    setRoute,
  } = useErpShallow((s) => ({
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    schools: s.schools,
    students: s.students,
    admissions: s.admissions,
    transactions: s.transactions,
    events: s.events,
    setRoute: s.setRoute,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const scope = { schoolId: school.id, branchId: activeBranchId, academicSession };
  const schoolStudents = students.filter((s) => matchesSchoolScope(s, scope));
  const schoolAdmissions = admissions.filter((a) => matchesSchoolScope(a, scope));
  const schoolTxns = transactions.filter((t) => matchesSchoolScope(t, scope));
  const schoolEvents = events.filter((e) => matchesSchoolScope(e, scope));

  const totalCollected = schoolTxns
    .filter((t) => t.status === 'Paid')
    .reduce((sum, t) => sum + t.netPaidInr, 0);
  const pendingAdmissions = schoolAdmissions.filter(
    (admission) => admission.status !== 'Approved' && admission.status !== 'Rejected'
  );
  const outstandingInvoices = schoolTxns.filter(
    (transaction) => transaction.status === 'Pending' || transaction.status === 'Overdue'
  );
  const outstandingTotal = outstandingInvoices.reduce(
    (sum, transaction) => sum + transaction.amountInr + transaction.lateFeeInr,
    0
  );
  const avgAttendance =
    schoolStudents.length > 0
      ? schoolStudents.reduce((s, st) => s + st.attendancePercent, 0) / schoolStudents.length
      : null;
  const upcomingEvents = schoolEvents
    .filter((event) => event.date >= dayjs().format('YYYY-MM-DD'))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${school.name} — Operations Dashboard`}
        subtitle={`${school.boardName} · ${school.city}, ${school.state} · Affiliation ${school.affiliationNumber} · UDISE ${school.udiseCode}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setRoute('board-engine')}>
              <span>Board Config Engine</span>
            </Button>
            <Button onClick={() => setRoute('students')}>
              <Plus className="w-3.5 h-3.5" />
              <span>Manage Students</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Active Students"
          value={schoolStudents.filter((s) => s.status === 'Active').length}
          subtext={`${schoolAdmissions.length} admissions in pipeline`}
          onClick={() => setRoute('students')}
        />
        <StatCard
          label="Admissions to Review"
          value={pendingAdmissions.length}
          subtext="Applications awaiting a decision"
          onClick={() => setRoute('admissions')}
        />
        <StatCard
          label="Average Attendance"
          value={avgAttendance === null ? '—' : `${avgAttendance.toFixed(1)}%`}
          onClick={() => setRoute('attendance')}
        />
        <StatCard
          label="Outstanding Fee Dues"
          value={formatINR(outstandingTotal)}
          subtext={`${outstandingInvoices.length} invoices pending or overdue · ${formatINR(totalCollected)} collected`}
          onClick={() => setRoute('fees')}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-8 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Weekly Student vs Staff Attendance (%)
              </h3>
              <p className="text-xs text-slate-500">Live six-day attendance comparison</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setRoute('attendance')}>
              <span>Attendance Register</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={AcademicService.getAttendanceWeeklySeries()}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[85, 100]} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="students" name="Students %" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.12} strokeWidth={2} />
                <Area type="monotone" dataKey="staff" name="Staff %" stroke="#16A34A" fill="#16A34A" fillOpacity={0.08} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-4 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Upcoming School Events
            </h3>
            <button
              type="button"
              onClick={() => setRoute('academics')}
              className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
            >
              Calendar
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingEvents.map((ev) => (
              <div key={ev.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{ev.title}</p>
                  <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {formatDate(ev.date, 'DD MMM')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">{ev.type} · {ev.description}</p>
              </div>
            ))}
            {upcomingEvents.length === 0 && (
              <p className="py-4 text-xs text-slate-500">No upcoming events in this academic session.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Quick Actions & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Quick Administrative Shortcuts
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'New Admission', route: 'admissions' as const },
              { label: 'Board Rules Engine', route: 'board-engine' as const },
              { label: 'Class Timetable', route: 'timetable' as const },
              { label: 'Collect School Fee', route: 'fees' as const },
              { label: 'Publish Circular', route: 'communication' as const },
              { label: 'Generate TC / ID', route: 'certificates' as const },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setRoute(item.route)}
                className="h-10 px-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 text-left text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-[#4F46E5] hover:text-[#4F46E5] transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-60" />
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-7 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Fee Transactions
            </h3>
            <button
              type="button"
              onClick={() => setRoute('fees')}
              className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
            >
              View Ledger
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {schoolTxns.slice(0, 5).map((txn) => (
              <div key={txn.id} className="px-6 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {txn.studentName} · {txn.className}
                  </p>
                  <p className="text-slate-500">
                    {txn.feeHead} · {txn.mode} · {formatDate(txn.date)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatINR(txn.netPaidInr || txn.amountInr)}
                  </p>
                  <StatusText status={txn.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function PrincipalDashboard() {
  const {
    activeSchoolId,
    activeBranchId,
    academicSession,
    schools,
    students,
    staff,
    leaves,
    results,
    complaints,
    updateLeaveStatus,
    approveResult,
    setRoute,
  } = useErpShallow((s) => ({
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    schools: s.schools,
    students: s.students,
    staff: s.staff,
    leaves: s.leaves,
    results: s.results,
    complaints: s.complaints,
    updateLeaveStatus: s.updateLeaveStatus,
    approveResult: s.approveResult,
    setRoute: s.setRoute,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const scope = { schoolId: school.id, branchId: activeBranchId, academicSession };
  const schoolStudents = students.filter((s) => matchesSchoolScope(s, scope) && s.status === 'Active');
  const schoolTeachers = staff.filter((s) => matchesSchoolScope(s, scope) && s.category === 'Teaching');
  const pendingLeaves = leaves.filter((l) => matchesSchoolScope(l, scope) && l.status === 'Pending');
  const pendingResults = results.filter(
    (r) => matchesSchoolScope(r, scope) && r.approvalStatus !== 'Approved'
  );
  const openComplaints = complaints.filter(
    (c) => matchesSchoolScope(c, scope) && c.status !== 'Resolved'
  );

  const avgScore =
    schoolStudents.length > 0
      ? schoolStudents.reduce((s, st) => s + st.overallPercent, 0) / schoolStudents.length
      : 89.4;

  const classPerformance = [
    { className: 'Class 5', avgPercent: 85.0, attendance: 92.8 },
    { className: 'Class 8', avgPercent: 94.6, attendance: 97.5 },
    { className: 'Class 10', avgPercent: 88.4, attendance: 94.0 },
    { className: 'Class 11', avgPercent: 91.2, attendance: 95.1 },
    { className: 'Class 12', avgPercent: 90.1, attendance: 93.8 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Principal Academic & Supervision Dashboard"
        subtitle={`${school.name} · Academic performance, teacher metrics, leave & examination approvals`}
        actions={
          <Button onClick={() => setRoute('principal-reports')}>
            <span>Academic Reports</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Active Students & Faculty"
          value={`${schoolStudents.length} / ${schoolTeachers.length}`}
          subtext="Students enrolled · Teaching faculty"
          onClick={() => setRoute('principal-academics')}
        />
        <StatCard
          label="School Academic Average"
          value={`${avgScore.toFixed(1)}%`}
          trend={{ text: '+2.4% vs Term 1', positive: true }}
          onClick={() => setRoute('principal-exams')}
        />
        <StatCard
          label="Pending Approvals"
          value={pendingLeaves.length + pendingResults.length}
          subtext={`${pendingLeaves.length} leaves · ${pendingResults.length} exam results`}
          onClick={() => setRoute('principal-leaves')}
        />
        <StatCard
          label="Parent Complaints Open"
          value={openComplaints.length}
          subtext="Escalations requiring supervision"
          onClick={() => setRoute('principal-complaints')}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-7 p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Class-Wise Academic Average vs Attendance (%)
          </h3>
          <p className="text-xs text-slate-500 mb-4">Comparative board-readiness snapshot across grades</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="className" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[70, 100]} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="avgPercent" name="Avg Marks %" fill="#4F46E5" radius={[3, 3, 0, 0]} />
                <Bar dataKey="attendance" name="Attendance %" fill="#16A34A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-5 p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Pending Leave &amp; Result Approvals
              </h3>
              <button
                type="button"
                onClick={() => setRoute('principal-leaves')}
                className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
              >
                All Leaves
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingLeaves.map((lv) => (
                <div key={lv.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {lv.applicantName} · {lv.leaveType}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatDate(lv.fromDate, 'DD MMM')} – {formatDate(lv.toDate, 'DD MMM')} · {lv.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => {
                        updateLeaveStatus(lv.id, 'Approved');
                        toast.success(`Approved leave for ${lv.applicantName}`);
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        updateLeaveStatus(lv.id, 'Rejected');
                        toast.info(`Rejected leave for ${lv.applicantName}`);
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}

              {pendingResults.map((res) => (
                <div key={res.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Result Approval: {res.studentName} ({res.className})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {res.examName} · {res.percentage}% ({res.grade})
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      approveResult(res.id, 'Approved');
                      toast.success(`Approved ${res.examName} result for ${res.studentName}`);
                    }}
                  >
                    Approve
                  </Button>
                </div>
              ))}

              {pendingLeaves.length === 0 && pendingResults.length === 0 && (
                <p className="py-6 text-xs text-slate-500 text-center">No pending approvals right now.</p>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function AccountantDashboard() {
  const {
    activeSchoolId,
    activeBranchId,
    academicSession,
    schools,
    transactions,
    expenses,
    scholarships,
    setRoute,
  } = useErpShallow(
    (s) => ({
      activeSchoolId: s.activeSchoolId,
      activeBranchId: s.activeBranchId,
      academicSession: s.academicSession,
      schools: s.schools,
      transactions: s.transactions,
      expenses: s.expenses,
      scholarships: s.scholarships,
      setRoute: s.setRoute,
    })
  );
  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const scope = { schoolId: school.id, branchId: activeBranchId, academicSession };
  const schoolTxns = transactions.filter((t) => matchesSchoolScope(t, scope));
  const schoolExpenses = expenses.filter((e) => matchesSchoolScope(e, scope));

  const collectedTotal = schoolTxns
    .filter((t) => t.status === 'Paid')
    .reduce((sum, t) => sum + t.netPaidInr, 0);
  const overdueTotal = schoolTxns
    .filter((t) => t.status === 'Overdue' || t.status === 'Pending')
    .reduce((sum, t) => sum + t.amountInr + t.lateFeeInr, 0);
  const expenseTotal = schoolExpenses.reduce((sum, e) => sum + e.amountInr, 0);
  const concessionBudget = scholarships
    .filter((s) => matchesSchoolScope(s, scope))
    .reduce((sum, s) => sum + s.budgetAllocatedInr, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accountant Financial Operations Dashboard"
        subtitle={`${school.name} · Daily collections, pending dues, scholarships, expenses & reconciliation`}
        actions={
          <>
            <Button variant="outline" onClick={() => setRoute('acc-reports')}>
              <span>Financial Reports</span>
            </Button>
            <Button onClick={() => setRoute('acc-collection')}>
              <Plus className="w-3.5 h-3.5" />
              <span>Collect Fee</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Fee Collected (Recent)"
          value={formatINR(collectedTotal)}
          trend={{ text: '+11.2% vs last month', positive: true }}
          onClick={() => setRoute('acc-payments')}
        />
        <StatCard
          label="Pending & Overdue Fees"
          value={formatINR(overdueTotal)}
          subtext={`${schoolTxns.filter((t) => t.status === 'Overdue').length} overdue invoices`}
          onClick={() => setRoute('acc-pending')}
        />
        <StatCard
          label="Monthly Expenses"
          value={formatINR(expenseTotal)}
          subtext={`${schoolExpenses.length} vouchers logged`}
          onClick={() => setRoute('acc-expenses')}
        />
        <StatCard
          label="Concession & Scholarship Pool"
          value={formatINR(concessionBudget)}
          subtext="RTE / EWS & Merit schemes"
          onClick={() => setRoute('acc-scholarships')}
        />
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Monthly Fee Collection vs Institutional Expenses (INR)
            </h3>
            <p className="text-xs text-slate-500">Six-month cashflow overview for {school.name}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setRoute('acc-reports')}>
            <span>Collection Reports</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={FeeService.getMonthlyCashflowInr()}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
              <Tooltip
                formatter={(value) => {
                  const num = Number(value ?? 0);
                  return [formatINR(num), 'Amount'];
                }}
              />
              <Bar dataKey="collected" name="Fee Collected" fill="#4F46E5" radius={[3, 3, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#64748B" radius={[3, 3, 0, 0]} />
              <Bar dataKey="pending" name="Pending Dues" fill="#F59E0B" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
