import React, { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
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
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Check,
  Download,
  Eye,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  AuditLog,
  EducationBoard,
  ErpRoute,
  IndianStateConfig,
  SchoolTenant,
  SubscriptionRecord,
  SupportTicket,
} from '../../types';
import { SuperAdminService } from '../../services/erpService';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { exportToCsv, formatDate, formatINR } from '../../lib/utils';
import {
  Button,
  Card,
  ConfirmDialog,
  DemoNotice,
  Drawer,
  FieldError,
  FieldLabel,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusText,
} from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';

const newSchoolSchema = z.object({
  name: z.string().min(3, 'School name is required.'),
  code: z.string().min(3, 'Short code is required (e.g. DPS-BLR-01).'),
  boardId: z.string().min(1, 'Select an education board.'),
  state: z.string().min(1, 'Select an Indian state.'),
  city: z.string().min(2, 'City is required.'),
  schoolType: z.enum(['Private Unaided', 'Public / Trust', 'International', 'Government Aided']),
  mediumOfInstruction: z.string().min(2, 'Medium is required.'),
  affiliationNumber: z.string().min(3, 'Affiliation number is required.'),
  udiseCode: z.string().min(6, 'UDISE+ code must be at least 6 characters.'),
  principalName: z.string().min(3, 'Principal name is required.'),
  adminEmail: z.string().email('Enter a valid school admin email.'),
  phone: z.string().min(8, 'Enter contact number.'),
  subscriptionPlanId: z.string().min(1),
});

type NewSchoolForm = z.infer<typeof newSchoolSchema>;

export function SuperAdminWorkspace({ route }: { route: ErpRoute }) {
  const {
    schools,
    boards,
    states,
    languages,
    plans,
    subscriptions,
    tickets,
    moduleFlags,
    auditLogs,
    setRoute,
    addSchool,
    updateSchoolStatus,
    addBoard,
    toggleBoardStatus,
    toggleStateEnabled,
    toggleLanguageEnabled,
    addPlan,
    updateTicketStatus,
    toggleModuleFlag,
    addAuditLog,
  } = useErpShallow((s) => ({
    schools: s.schools,
    boards: s.boards,
    states: s.states,
    languages: s.languages,
    plans: s.plans,
    subscriptions: s.subscriptions,
    tickets: s.tickets,
    moduleFlags: s.moduleFlags,
    auditLogs: s.auditLogs,
    setRoute: s.setRoute,
    addSchool: s.addSchool,
    updateSchoolStatus: s.updateSchoolStatus,
    addBoard: s.addBoard,
    toggleBoardStatus: s.toggleBoardStatus,
    toggleStateEnabled: s.toggleStateEnabled,
    toggleLanguageEnabled: s.toggleLanguageEnabled,
    addPlan: s.addPlan,
    updateTicketStatus: s.updateTicketStatus,
    toggleModuleFlag: s.toggleModuleFlag,
    addAuditLog: s.addAuditLog,
  }));

  const [selectedSchool, setSelectedSchool] = useState<SchoolTenant | null>(null);
  const [addSchoolOpen, setAddSchoolOpen] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState<SchoolTenant | null>(null);

  const [addBoardOpen, setAddBoardOpen] = useState(false);
  const [boardDraft, setBoardDraft] = useState({
    code: '',
    name: '',
    scope: 'State' as EducationBoard['scope'],
    stateCoverage: '',
    defaultGradingType: 'Percentage & Division' as EducationBoard['defaultGradingType'],
  });

  const [addPlanOpen, setAddPlanOpen] = useState(false);
  const [planDraft, setPlanDraft] = useState({
    name: '',
    tier: 'Growth' as 'Starter' | 'Growth' | 'Enterprise' | 'Multi-Campus',
    monthlyPriceInr: 15000,
    annualPriceInr: 160000,
    maxStudents: 1500,
    maxBranches: 2,
  });

  const [globalSettings, setGlobalSettings] = useState({
    platformName: 'BharatEd India School ERP',
    supportEmail: 'support@bharated.in',
    gstNumber: '27AABCB9182D1Z4',
    defaultSession: '2026-27',
    enforceOtp: true,
    allowSelfRegistration: true,
  });

  const schoolForm = useForm<NewSchoolForm>({
    resolver: zodResolver(newSchoolSchema),
    defaultValues: {
      name: '',
      code: '',
      boardId: boards[0]?.id || 'BRD-CBSE',
      state: 'Maharashtra',
      city: '',
      schoolType: 'Private Unaided',
      mediumOfInstruction: 'English',
      affiliationNumber: '',
      udiseCode: '',
      principalName: '',
      adminEmail: '',
      phone: '+91 ',
      subscriptionPlanId: plans[1]?.id || 'PLN-GROWTH',
    },
  });

  const pendingSchools = useMemo(
    () => schools.filter((s) => s.status === 'Pending Approval'),
    [schools]
  );

  const totalStudentsPlatform = useMemo(
    () => schools.reduce((sum, s) => sum + s.studentCount, 0),
    [schools]
  );

  const activeAnnualRevenue = useMemo(
    () =>
      subscriptions
        .filter((s) => s.status === 'Active')
        .reduce((sum, s) => sum + s.amountInr, 0),
    [subscriptions]
  );

  const onCreateSchool = (values: NewSchoolForm) => {
    const board = boards.find((b) => b.id === values.boardId);
    addSchool({
      ...values,
      boardName: board?.code || 'CBSE',
      status: 'Active',
      subscriptionStatus: 'Active',
      studentCount: 0,
      staffCount: 1,
      academicSessions: ['2026-27'],
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      holidays: [{ date: '2026-08-15', title: 'Independence Day', type: 'National' }],
      branches: [
        {
          id: `BR-${Date.now().toString().slice(-4)}`,
          name: `${values.city} Main Campus`,
          city: values.city,
          address: values.city,
          studentCount: 0,
        },
      ],
      brandColor: '#4F46E5',
    });
    toast.success(`Registered ${values.name} on BharatEd ERP.`);
    schoolForm.reset();
    setAddSchoolOpen(false);
  };

  // School Table Columns
  const schoolColumns = useMemo<ColumnDef<SchoolTenant, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {row.original.code}
          </span>
        ),
      },
      {
        accessorKey: 'name',
        header: 'School & Principal',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-white text-sm">
              {row.original.name}
            </p>
            <p className="text-xs text-slate-500">
              {row.original.principalName} · UDISE {row.original.udiseCode}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'boardName',
        header: 'Board & State',
        cell: ({ row }) => (
          <span className="text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
            {row.original.boardName} · {row.original.state}
          </span>
        ),
      },
      {
        accessorKey: 'studentCount',
        header: 'Students',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-slate-900 dark:text-white">
            {row.original.studentCount.toLocaleString('en-IN')}
          </span>
        ),
      },
      {
        accessorKey: 'subscriptionStatus',
        header: 'Subscription',
        cell: ({ row }) => <StatusText status={row.original.subscriptionStatus} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedSchool(row.original)}>
              <Eye className="w-3.5 h-3.5" />
              <span>Details</span>
            </Button>
            {row.original.status === 'Active' ? (
              <button
                type="button"
                onClick={() => setConfirmSuspend(row.original)}
                className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
              >
                Suspend
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  updateSchoolStatus(row.original.id, 'Active');
                  toast.success(`Activated ${row.original.name}`);
                }}
                className="text-xs font-medium text-[#16A34A] hover:underline cursor-pointer"
              >
                Activate
              </button>
            )}
          </div>
        ),
      },
    ],
    [updateSchoolStatus]
  );

  // 1. SUPER ADMIN DASHBOARD
  if (route === 'sa-dashboard') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Super Admin Global Dashboard"
          subtitle="India-wide multi-tenant SaaS operations across all registered schools, states, and education boards."
          actions={
            <>
              <Button variant="outline" onClick={() => setRoute('sa-approvals')}>
                <span>Approvals ({pendingSchools.length})</span>
              </Button>
              <Button onClick={() => setAddSchoolOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Register School</span>
              </Button>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Registered Schools"
            value={schools.length}
            trend={{ text: '+12% QoQ', positive: true }}
            subtext={`${schools.filter((s) => s.status === 'Active').length} active · ${pendingSchools.length} pending`}
            onClick={() => setRoute('sa-schools')}
          />
          <StatCard
            label="Total Enrolled Students"
            value={totalStudentsPlatform.toLocaleString('en-IN')}
            subtext="Across active Indian tenants"
          />
          <StatCard
            label="Annual Recurring Revenue"
            value={formatINR(activeAnnualRevenue)}
            trend={{ text: '+18.4% YoY', positive: true }}
            subtext="Verified subscriptions"
            onClick={() => setRoute('sa-revenue')}
          />
          <StatCard
            label="Open Support Tickets"
            value={tickets.filter((t) => t.status !== 'Resolved').length}
            subtext={`${boards.filter((b) => b.status === 'Active').length} active education boards`}
            onClick={() => setRoute('sa-tickets')}
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <Card className="xl:col-span-8 p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Platform MRR &amp; Subscription Growth (₹ Lakhs)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Six-month SaaS recurring billing trajectory across all Indian states
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setRoute('sa-revenue')}>
                <span>Full Analytics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={SuperAdminService.getRevenueTrendSeries()} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="saMrrFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}L`} />
                  <Tooltip
                    formatter={(value) => {
                      const num = value ?? 0;
                      return [`₹${num} Lakhs`, 'MRR'];
                    }}
                  />
                  <Area type="monotone" dataKey="mrrLakhs" stroke="#4F46E5" strokeWidth={2} fill="url(#saMrrFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="xl:col-span-4 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Pending School Approvals
                </h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {pendingSchools.length} waiting
                </span>
              </div>
              {pendingSchools.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  All school registration applications have been reviewed.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingSchools.map((sch) => (
                    <div key={sch.id} className="py-3 space-y-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {sch.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sch.boardName} · {sch.city}, {sch.state} · UDISE {sch.udiseCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => {
                            updateSchoolStatus(sch.id, 'Active');
                            toast.success(`Approved ${sch.name}`);
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            updateSchoolStatus(sch.id, 'Rejected');
                            toast.info(`Rejected ${sch.name}`);
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <span className="text-xs text-slate-500">UDISE+ &amp; affiliation checks</span>
              <button
                type="button"
                onClick={() => setRoute('sa-approvals')}
                className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
              >
                Open Queue
              </button>
            </div>
          </Card>
        </div>

        {/* Recent Platform Audit Activity */}
        <Card className="overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Platform Activity &amp; Audit Trail
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setRoute('sa-audit')}>
              <span>All Audit Logs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-medium text-slate-900 dark:text-white">{log.actor}</span>{' '}
                  <span className="text-slate-500">· {log.schoolName} · {log.details}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusText status={log.status} />
                  <span className="font-mono text-slate-400 tabular-nums">{log.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {renderAddSchoolModal()}
      </div>
    );
  }

  function renderAddSchoolModal() {
    return (
      <Modal
        open={addSchoolOpen}
        onClose={() => setAddSchoolOpen(false)}
        title="Register New School Tenant"
        description="Onboard any Indian school with its education board, state, UDISE+ code, and subscription plan."
        size="xl"
      >
        <form onSubmit={schoolForm.handleSubmit(onCreateSchool)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>School Full Name</FieldLabel>
              <Input placeholder="e.g. Bharatiya Vidya Bhavan Senior Secondary" {...schoolForm.register('name')} />
              <FieldError message={schoolForm.formState.errors.name?.message} />
            </div>
            <div>
              <FieldLabel required>Tenant Code</FieldLabel>
              <Input placeholder="BVB-MH-07" {...schoolForm.register('code')} />
              <FieldError message={schoolForm.formState.errors.code?.message} />
            </div>
            <div>
              <FieldLabel required>Education Board</FieldLabel>
              <Select {...schoolForm.register('boardId')}>
                {boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Indian State / UT</FieldLabel>
              <Select {...schoolForm.register('state')}>
                {states.map((st) => (
                  <option key={st.code} value={st.name}>
                    {st.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>City</FieldLabel>
              <Input placeholder="Pune" {...schoolForm.register('city')} />
              <FieldError message={schoolForm.formState.errors.city?.message} />
            </div>
            <div>
              <FieldLabel required>School Type</FieldLabel>
              <Select {...schoolForm.register('schoolType')}>
                {['Private Unaided', 'Public / Trust', 'International', 'Government Aided'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Medium of Instruction</FieldLabel>
              <Input placeholder="English / Hindi / Marathi" {...schoolForm.register('mediumOfInstruction')} />
            </div>
            <div>
              <FieldLabel required>Board Affiliation No.</FieldLabel>
              <Input placeholder="1130492" {...schoolForm.register('affiliationNumber')} />
              <FieldError message={schoolForm.formState.errors.affiliationNumber?.message} />
            </div>
            <div>
              <FieldLabel required>UDISE+ Code</FieldLabel>
              <Input placeholder="27251004218" {...schoolForm.register('udiseCode')} />
              <FieldError message={schoolForm.formState.errors.udiseCode?.message} />
            </div>
            <div>
              <FieldLabel required>Principal Name</FieldLabel>
              <Input placeholder="Dr. Sunita Kulkarni" {...schoolForm.register('principalName')} />
              <FieldError message={schoolForm.formState.errors.principalName?.message} />
            </div>
            <div>
              <FieldLabel required>School Admin Email</FieldLabel>
              <Input type="email" placeholder="admin@school.edu.in" {...schoolForm.register('adminEmail')} />
              <FieldError message={schoolForm.formState.errors.adminEmail?.message} />
            </div>
            <div>
              <FieldLabel required>Phone</FieldLabel>
              <Input {...schoolForm.register('phone')} />
            </div>
            <div>
              <FieldLabel required>Subscription Plan</FieldLabel>
              <Select {...schoolForm.register('subscriptionPlanId')}>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatINR(p.annualPriceInr)}/yr)
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddSchoolOpen(false)}>Cancel</Button>
            <Button type="submit">Register School</Button>
          </div>
        </form>
      </Modal>
    );
  }

  // 2. REGISTERED SCHOOLS
  if (route === 'sa-schools') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Registered Schools Directory"
          subtitle="Manage every onboarded Indian school tenant, branch topology, board affiliation, and status."
          actions={
            <>
              <Button
                variant="outline"
                onClick={() =>
                  exportToCsv(
                    'bharated-schools.csv',
                    ['Code', 'School Name', 'Board', 'State', 'City', 'UDISE+', 'Students', 'Status'],
                    schools.map((s) => [s.code, s.name, s.boardName, s.state, s.city, s.udiseCode, s.studentCount, s.status])
                  )
                }
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </Button>
              <Button onClick={() => setAddSchoolOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Register School</span>
              </Button>
            </>
          }
        />

        <DataTable
          data={schools}
          columns={schoolColumns}
          searchPlaceholder="Search school name, code, city, state, board…"
          summaryText="Multi-tenant isolation enforced per school ID"
        />

        <Drawer
          open={Boolean(selectedSchool)}
          onClose={() => setSelectedSchool(null)}
          title={selectedSchool?.name || ''}
          subtitle={
            selectedSchool
              ? `${selectedSchool.code} · ${selectedSchool.boardName} · ${selectedSchool.city}, ${selectedSchool.state}`
              : undefined
          }
        >
          {selectedSchool && (
            <div className="space-y-6 text-xs">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-slate-500">UDISE+ Code</p>
                  <p className="font-mono font-medium text-slate-900 dark:text-white mt-0.5">
                    {selectedSchool.udiseCode}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Affiliation Number</p>
                  <p className="font-mono font-medium text-slate-900 dark:text-white mt-0.5">
                    {selectedSchool.affiliationNumber}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">School Type &amp; Medium</p>
                  <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                    {selectedSchool.schoolType} · {selectedSchool.mediumOfInstruction}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Principal</p>
                  <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                    {selectedSchool.principalName}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Branches ({selectedSchool.branches.length})
                </h4>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                  {selectedSchool.branches.map((br) => (
                    <div key={br.id} className="p-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{br.name}</p>
                        <p className="text-slate-500">{br.address}</p>
                      </div>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {br.studentCount} students
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <Button variant="outline" onClick={() => setSelectedSchool(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </Drawer>

        <ConfirmDialog
          open={Boolean(confirmSuspend)}
          onClose={() => setConfirmSuspend(null)}
          onConfirm={() => {
            if (confirmSuspend) {
              updateSchoolStatus(confirmSuspend.id, 'Suspended');
              toast.warning(`Suspended ${confirmSuspend.name}`);
            }
          }}
          title="Suspend school tenant?"
          description={`Suspending ${confirmSuspend?.name} will temporarily block portal access for its School Admin, Principal, and Accountant until reactivated.`}
          confirmLabel="Suspend School"
        />

        {renderAddSchoolModal()}
      </div>
    );
  }

  // 3. SCHOOL APPROVALS
  if (route === 'sa-approvals') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="School Registration Approvals"
          subtitle="Verify affiliation numbers, UDISE+ codes, and institutional credentials before activating new tenants."
        />
        <Card className="overflow-hidden">
          {pendingSchools.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No pending registrations in the approval queue.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {pendingSchools.map((sch) => (
                <div
                  key={sch.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {sch.name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {sch.boardName} · {sch.city}, {sch.state} · {sch.schoolType} · Medium:{' '}
                      {sch.mediumOfInstruction}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      UDISE+: {sch.udiseCode} · Affiliation: {sch.affiliationNumber} · Principal:{' '}
                      {sch.principalName} · Applied {formatDate(sch.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="success"
                      onClick={() => {
                        updateSchoolStatus(sch.id, 'Active');
                        toast.success(`Approved and activated ${sch.name}`);
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve &amp; Activate</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        updateSchoolStatus(sch.id, 'Rejected');
                        toast.info(`Rejected application for ${sch.name}`);
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // 4. SUBSCRIPTION PLANS
  if (route === 'sa-plans') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="SaaS Subscription Plans"
          subtitle="Configure institutional pricing tiers, student caps, branch allowances, and included ERP modules."
          actions={
            <Button onClick={() => setAddPlanOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Create Plan</span>
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {plans.map((plan) => (
            <Card key={plan.id} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#4F46E5]">{plan.tier} Tier</span>
                  <StatusText status={plan.status} />
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {plan.name}
                </h3>
                <p className="mt-3 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatINR(plan.monthlyPriceInr)}
                  <span className="text-xs font-normal text-slate-500"> /mo</span>
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  or {formatINR(plan.annualPriceInr)} billed annually
                </p>

                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <p className="font-mono tabular-nums">
                    Up to {plan.maxStudents.toLocaleString('en-IN')} students · {plan.maxBranches}{' '}
                    {plan.maxBranches === 1 ? 'branch' : 'branches'}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {plan.includedModules.map((mod) => (
                      <li key={mod} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                        <span>{mod}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono tabular-nums">{plan.activeSchools} active schools</span>
                <button
                  type="button"
                  onClick={() => setRoute('sa-subscriptions')}
                  className="font-medium text-[#4F46E5] hover:underline cursor-pointer"
                >
                  Subscribers
                </button>
              </div>
            </Card>
          ))}
        </div>

        <Modal open={addPlanOpen} onClose={() => setAddPlanOpen(false)} title="Create Subscription Plan" size="md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addPlan({
                ...planDraft,
                includedModules: ['All Core ERP Modules', 'Board Engine', 'Reports & Analytics'],
                activeSchools: 0,
                status: 'Active',
              });
              toast.success(`Created plan ${planDraft.name}`);
              setAddPlanOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel required>Plan Name</FieldLabel>
              <Input required value={planDraft.name} onChange={(e) => setPlanDraft({ ...planDraft, name: e.target.value })} placeholder="e.g. Regional Trust Plus" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Monthly Price (₹)</FieldLabel>
                <Input type="number" required value={planDraft.monthlyPriceInr} onChange={(e) => setPlanDraft({ ...planDraft, monthlyPriceInr: Number(e.target.value) })} />
              </div>
              <div>
                <FieldLabel>Annual Price (₹)</FieldLabel>
                <Input type="number" required value={planDraft.annualPriceInr} onChange={(e) => setPlanDraft({ ...planDraft, annualPriceInr: Number(e.target.value) })} />
              </div>
              <div>
                <FieldLabel>Max Students</FieldLabel>
                <Input type="number" required value={planDraft.maxStudents} onChange={(e) => setPlanDraft({ ...planDraft, maxStudents: Number(e.target.value) })} />
              </div>
              <div>
                <FieldLabel>Max Branches</FieldLabel>
                <Input type="number" required value={planDraft.maxBranches} onChange={(e) => setPlanDraft({ ...planDraft, maxBranches: Number(e.target.value) })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button variant="outline" onClick={() => setAddPlanOpen(false)}>Cancel</Button>
              <Button type="submit">Create Plan</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // 5. SUBSCRIPTIONS
  if (route === 'sa-subscriptions') {
    const subCols: ColumnDef<SubscriptionRecord, unknown>[] = [
      { accessorKey: 'id', header: 'Sub ID', cell: ({ row }) => <span className="font-mono text-xs">{row.original.id}</span> },
      { accessorKey: 'schoolName', header: 'School', cell: ({ row }) => <span className="font-medium text-slate-900 dark:text-white text-sm">{row.original.schoolName}</span> },
      { accessorKey: 'planName', header: 'Plan & Cycle', cell: ({ row }) => <span className="text-xs">{row.original.planName} · {row.original.billingCycle}</span> },
      { accessorKey: 'amountInr', header: 'Amount', cell: ({ row }) => <span className="font-mono text-xs tabular-nums font-medium">{formatINR(row.original.amountInr)}</span> },
      { accessorKey: 'paymentMode', header: 'Payment Mode', cell: ({ row }) => <span className="text-xs text-slate-600 dark:text-slate-400">{row.original.paymentMode}</span> },
      { accessorKey: 'renewalDate', header: 'Renewal Date', cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{formatDate(row.original.renewalDate)}</span> },
      { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusText status={row.original.status} /> },
    ];
    return (
      <div className="space-y-6">
        <PageHeader
          title="School Subscriptions & Payment Monitoring"
          subtitle="Track institutional billing cycles, renewal dates, and payment status across tenants."
        />
        <DemoNotice>
          Demo Billing Ledger: Online gateway webhooks (Razorpay / Stripe India / UPI AutoPay) are simulated in this frontend prototype.
        </DemoNotice>
        <DataTable data={subscriptions} columns={subCols} searchPlaceholder="Search school, plan, payment mode…" />
      </div>
    );
  }

  // 6. REVENUE ANALYTICS
  if (route === 'sa-revenue') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="SaaS Revenue Analytics"
          subtitle="Monthly recurring revenue, annual billing collections, and tier distribution in Indian Rupees (INR)."
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Current MRR" value="₹63.4 Lakhs" trend={{ text: '+7.6% MoM', positive: true }} />
          <StatCard label="Annual Run Rate (ARR)" value="₹7.61 Cr" subtext="539 billed campuses" />
          <StatCard label="Net Revenue Retention" value="114.2%" subtext="Multi-branch upgrades" />
        </div>
        <Card className="p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            MRR vs Cash Collected (₹ Lakhs)
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={SuperAdminService.getRevenueTrendSeries()}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="mrrLakhs" name="MRR (₹L)" fill="#4F46E5" radius={[3, 3, 0, 0]} />
                <Bar dataKey="collectionsLakhs" name="Collected (₹L)" fill="#16A34A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    );
  }

  // 7. EDUCATION BOARDS MANAGEMENT
  if (route === 'sa-boards') {
    const boardCols: ColumnDef<EducationBoard, unknown>[] = [
      { accessorKey: 'code', header: 'Board Code', cell: ({ row }) => <span className="font-mono text-xs font-semibold text-[#4F46E5]">{row.original.code}</span> },
      { accessorKey: 'name', header: 'Board Name', cell: ({ row }) => <span className="text-sm font-medium text-slate-900 dark:text-white">{row.original.name}</span> },
      { accessorKey: 'scope', header: 'Scope & Coverage', cell: ({ row }) => <span className="text-xs text-slate-600 dark:text-slate-400">{row.original.scope} · {row.original.stateCoverage}</span> },
      { accessorKey: 'defaultGradingType', header: 'Default Grading', cell: ({ row }) => <span className="text-xs">{row.original.defaultGradingType}</span> },
      { accessorKey: 'activeSchoolsCount', header: 'Schools', cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.activeSchoolsCount}</span> },
      { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusText status={row.original.status} /> },
      {
        id: 'toggle',
        header: 'Control',
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              toggleBoardStatus(row.original.id);
              toast.info(`Updated ${row.original.code} availability.`);
            }}
          >
            {row.original.status === 'Active' ? 'Disable' : 'Enable'}
          </Button>
        ),
      },
    ];
    return (
      <div className="space-y-6">
        <PageHeader
          title="India Education Boards Registry"
          subtitle="Manage national, international, and Indian state education boards supported by the configurable Board Engine."
          actions={
            <Button onClick={() => setAddBoardOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Education Board</span>
            </Button>
          }
        />
        <DataTable data={boards} columns={boardCols} searchPlaceholder="Search CBSE, ICSE, IB, RBSE, Tamil Nadu…" />

        <Modal open={addBoardOpen} onClose={() => setAddBoardOpen(false)} title="Add Education Board" size="md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addBoard({ ...boardDraft, activeSchoolsCount: 0, status: 'Active' });
              toast.success(`Added board ${boardDraft.code}`);
              setAddBoardOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <FieldLabel required>Board Code</FieldLabel>
              <Input required placeholder="e.g. BSEB / PSEB / NIOS" value={boardDraft.code} onChange={(e) => setBoardDraft({ ...boardDraft, code: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Official Board Name</FieldLabel>
              <Input required value={boardDraft.name} onChange={(e) => setBoardDraft({ ...boardDraft, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Scope</FieldLabel>
                <Select value={boardDraft.scope} onChange={(e) => setBoardDraft({ ...boardDraft, scope: e.target.value as EducationBoard['scope'] })}>
                  <option value="National">National</option>
                  <option value="International">International</option>
                  <option value="State">State</option>
                </Select>
              </div>
              <div>
                <FieldLabel required>State / Coverage</FieldLabel>
                <Input required placeholder="e.g. Bihar / Pan-India" value={boardDraft.stateCoverage} onChange={(e) => setBoardDraft({ ...boardDraft, stateCoverage: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button variant="outline" onClick={() => setAddBoardOpen(false)}>Cancel</Button>
              <Button type="submit">Add Board</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // 8. INDIAN STATES
  if (route === 'sa-states') {
    const stateCols: ColumnDef<IndianStateConfig, unknown>[] = [
      { accessorKey: 'code', header: 'Code', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.code}</span> },
      { accessorKey: 'name', header: 'State / UT', cell: ({ row }) => <span className="font-medium text-slate-900 dark:text-white text-sm">{row.original.name}</span> },
      { accessorKey: 'region', header: 'Region', cell: ({ row }) => <span className="text-xs">{row.original.region}</span> },
      { accessorKey: 'primaryStateBoard', header: 'Primary State Board', cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-300">{row.original.primaryStateBoard}</span> },
      { accessorKey: 'officialLanguages', header: 'Languages', cell: ({ row }) => <span className="text-xs text-slate-500">{row.original.officialLanguages.join(' · ')}</span> },
      { accessorKey: 'schoolsOnboarded', header: 'Schools', cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.schoolsOnboarded}</span> },
      {
        accessorKey: 'enabled',
        header: 'Status',
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              toggleStateEnabled(row.original.code);
              toast.info(`Updated ${row.original.name} regional availability.`);
            }}
          >
            {row.original.enabled ? 'Enabled' : 'Disabled'}
          </Button>
        ),
      },
    ];
    return (
      <div className="space-y-6">
        <PageHeader
          title="Indian States & Regional Compliance"
          subtitle="Manage state board mappings, regional languages, and holiday templates across Indian states and UTs."
        />
        <DataTable data={states} columns={stateCols} searchPlaceholder="Search state, region, board…" />
      </div>
    );
  }

  // 9. LANGUAGES
  if (route === 'sa-languages') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Multi-Language Localization Settings"
          subtitle="Enable Indian languages for school circulars, report card headers, and ERP navigation."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {languages.map((lang) => (
            <Card key={lang.code} className="p-5 flex items-center justify-between gap-4">
              <div>
                <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {lang.name}{' '}
                  <span className="text-slate-500 font-normal text-sm">({lang.nativeName})</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Script: {lang.script} · Locale: <span className="font-mono">{lang.code}-IN</span>
                </p>
              </div>
              <Button
                variant={lang.enabled ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  toggleLanguageEnabled(lang.code);
                  toast.info(`${lang.name} ${lang.enabled ? 'disabled' : 'enabled'}.`);
                }}
              >
                {lang.enabled ? 'Enabled' : 'Enable'}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // 10. SYSTEM MODULES & PERMISSIONS
  if (route === 'sa-modules') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="System-Wide Modules & Feature Permissions"
          subtitle="Control global SaaS module availability and role access boundaries across all tenants."
        />
        <Card className="divide-y divide-slate-200 dark:divide-slate-800">
          {moduleFlags.map((mod) => (
            <div key={mod.id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {mod.name}{' '}
                  <span className="text-xs font-normal text-slate-400">· {mod.category}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1.5">
                  Roles: {mod.allowedRoles.join(' / ')}
                </p>
              </div>
              <Button
                variant={mod.enabledGlobally ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  toggleModuleFlag(mod.id);
                  toast.info(`${mod.name} updated.`);
                }}
              >
                {mod.enabledGlobally ? 'Enabled Globally' : 'Disabled'}
              </Button>
            </div>
          ))}
        </Card>
      </div>
    );
  }

  // 11. SUPPORT TICKETS
  if (route === 'sa-tickets') {
    const ticketCols: ColumnDef<SupportTicket, unknown>[] = [
      { accessorKey: 'id', header: 'Ticket', cell: ({ row }) => <span className="font-mono text-xs">{row.original.id}</span> },
      {
        accessorKey: 'subject',
        header: 'Issue & School',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-white text-sm">{row.original.subject}</p>
            <p className="text-xs text-slate-500">{row.original.schoolName} · {row.original.category} · Raised by {row.original.raisedBy}</p>
          </div>
        ),
      },
      { accessorKey: 'priority', header: 'Priority', cell: ({ row }) => <StatusText status={row.original.priority} /> },
      { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusText status={row.original.status} /> },
      {
        id: 'update',
        header: 'Workflow',
        enableSorting: false,
        cell: ({ row }) => (
          <Select
            value={row.original.status}
            aria-label={`Status for ${row.original.id}`}
            onChange={(e) => {
              updateTicketStatus(row.original.id, e.target.value as SupportTicket['status']);
              toast.success(`Updated ${row.original.id}`);
            }}
            className="h-8 text-xs max-w-[140px]"
          >
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </Select>
        ),
      },
    ];
    return (
      <div className="space-y-6">
        <PageHeader
          title="Tenant Support Tickets"
          subtitle="Resolve board configuration, billing, and data onboarding requests from schools."
        />
        <DataTable data={tickets} columns={ticketCols} searchPlaceholder="Search ticket subject, school, category…" />
      </div>
    );
  }

  // 12. AUDIT LOGS
  if (route === 'sa-audit') {
    const auditCols: ColumnDef<AuditLog, unknown>[] = [
      { accessorKey: 'timestamp', header: 'Timestamp', cell: ({ row }) => <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">{row.original.timestamp}</span> },
      { accessorKey: 'actor', header: 'Actor', cell: ({ row }) => <div><p className="text-xs font-medium text-slate-900 dark:text-white">{row.original.actor}</p><p className="text-[11px] text-slate-500">{row.original.role}</p></div> },
      { accessorKey: 'schoolName', header: 'School Scope', cell: ({ row }) => <span className="text-xs">{row.original.schoolName}</span> },
      { accessorKey: 'action', header: 'Event', cell: ({ row }) => <div><p className="font-mono text-xs font-medium">{row.original.action}</p><p className="text-[11px] text-slate-500">{row.original.module}</p></div> },
      { accessorKey: 'status', header: 'Outcome', cell: ({ row }) => <StatusText status={row.original.status} /> },
      { accessorKey: 'details', header: 'Details', cell: ({ row }) => <span className="text-xs text-slate-600 dark:text-slate-400">{row.original.details}</span> },
    ];
    return (
      <div className="space-y-6">
        <PageHeader
          title="Global Security & Compliance Audit Logs"
          subtitle="Track tenant provisioning, board configuration edits, financial actions, and role denials."
          actions={
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv(
                  'bharated-audit-logs.csv',
                  ['Timestamp', 'Actor', 'Role', 'School', 'Module', 'Action', 'Status', 'Details'],
                  auditLogs.map((l) => [l.timestamp, l.actor, l.role, l.schoolName, l.module, l.action, l.status, l.details])
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit CSV</span>
            </Button>
          }
        />
        <DataTable data={auditLogs} columns={auditCols} searchPlaceholder="Search actor, action, school, details…" />
      </div>
    );
  }

  // 13. GLOBAL SETTINGS
  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Platform Settings & Super Admin Profile"
        subtitle="Configure platform identity, GST invoicing metadata, OTP security policy, and onboarding rules."
      />
      <Card className="p-6 max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAuditLog('Global Settings', 'UPDATE_PLATFORM_SETTINGS', 'Saved global SaaS parameters.');
            toast.success('Platform settings saved.');
          }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Platform Brand Name</FieldLabel>
              <Input
                value={globalSettings.platformName}
                onChange={(e) => setGlobalSettings({ ...globalSettings, platformName: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Primary Support Email</FieldLabel>
              <Input
                type="email"
                value={globalSettings.supportEmail}
                onChange={(e) => setGlobalSettings({ ...globalSettings, supportEmail: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Platform GSTIN (India Billing)</FieldLabel>
              <Input
                value={globalSettings.gstNumber}
                onChange={(e) => setGlobalSettings({ ...globalSettings, gstNumber: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Default Academic Session</FieldLabel>
              <Select
                value={globalSettings.defaultSession}
                onChange={(e) => setGlobalSettings({ ...globalSettings, defaultSession: e.target.value })}
              >
                <option value="2025-26">AY 2025-26</option>
                <option value="2026-27">AY 2026-27</option>
                <option value="2027-28">AY 2027-28</option>
              </Select>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={globalSettings.enforceOtp}
                onChange={(e) => setGlobalSettings({ ...globalSettings, enforceOtp: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#4F46E5]"
              />
              <span>Require 2FA / OTP verification for Super Admin and Accountant logins</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={globalSettings.allowSelfRegistration}
                onChange={(e) =>
                  setGlobalSettings({ ...globalSettings, allowSelfRegistration: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#4F46E5]"
              />
              <span>Allow new Indian schools to submit self-registration applications for review</span>
            </label>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#4F46E5]" />
              <span>Changes logged to Platform Audit Trail</span>
            </span>
            <Button type="submit">Save Global Settings</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
