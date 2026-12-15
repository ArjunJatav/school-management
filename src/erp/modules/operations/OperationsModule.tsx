import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import {
  BookMarked,
  Bus,
  Check,
  Download,
  Eye,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Plus,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { useErpShallow } from '../../hooks/useErpSelectors';
import type {
  CommunicationNotice,
  ErpRoute,
  InventoryItem,
  LeaveRequest,
  LibraryBook,
  ParentComplaint,
  StaffMember,
  TransportRoute,
} from '../../types';
import {
  Button,
  Card,
  DemoNotice,
  Drawer,
  FieldError,
  FieldLabel,
  Input,
  Modal,
  PageHeader,
  SegmentedTabs,
  Select,
  StatCard,
  StatusText,
  Textarea,
} from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';
import { exportToCsv, formatDate, formatINR } from '../../lib/utils';
import { matchesSchoolScope } from '../../lib/schoolScope';

const staffSchema = z.object({
  fullName: z.string().min(2, 'Enter staff full name'),
  category: z.enum(['Teaching', 'Non-Teaching']),
  designation: z.string().min(2, 'Enter designation'),
  department: z.string().min(2, 'Enter department'),
  qualification: z.string().min(2, 'Enter qualification'),
  experienceYears: z.number().min(0, 'Experience cannot be negative').max(60, 'Enter a valid number of years'),
  previousEmployer: z.string().optional(),
  previousDesignation: z.string().optional(),
  subjectsTaught: z.string().optional(),
  certifications: z.string().optional(),
  email: z.string().email('Enter valid email'),
  phone: z.string().min(10, 'Enter valid phone number'),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z
    .string()
    .refine((value) => !value || value.replace(/\D/g, '').length >= 10, 'Enter a valid phone number'),
  address: z.string().optional(),
  joiningDate: z.string().min(1, 'Select joining date'),
  employmentType: z.enum(['Full-time', 'Part-time', 'Contract', 'Visiting']),
  monthlySalaryInr: z.number().min(5000, 'Enter valid monthly salary'),
});

type StaffFormValues = z.infer<typeof staffSchema>;

export function OperationsModule({ route }: { route: ErpRoute }) {
  if (route === 'teachers' || route === 'staff' || route === 'principal-teachers') {
    return (
      <StaffDirectoryView
        mode={
          route === 'teachers'
            ? 'teachers'
            : route === 'principal-teachers'
              ? 'performance'
              : 'all'
        }
      />
    );
  }
  if (route === 'principal-leaves') return <LeavesApprovalView />;
  if (route === 'principal-complaints') return <ComplaintsView />;
  if (route === 'transport') return <TransportView />;
  if (route === 'library') return <LibraryView />;
  if (route === 'inventory') return <InventoryView />;
  return <CommunicationView />;
}

/* ============================================================================
 * MODULE 10: TEACHERS, STAFF, PAYROLL & TEACHER PERFORMANCE
 * ========================================================================== */
function StaffDirectoryView({ mode }: { mode: 'teachers' | 'all' | 'performance' }) {
  const { staff, activeSchoolId, activeBranchId, academicSession, addStaff, updateStaff } = useErpShallow((s) => ({
    staff: s.staff,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addStaff: s.addStaff,
    updateStaff: s.updateStaff,
  }));
  const [modalOpen, setModalOpen] = useState(false);
  const [profileStaffId, setProfileStaffId] = useState<string | null>(null);
  const profileStaff = staff.find((member) => member.id === profileStaffId) || null;

  const list = useMemo(() => {
    const bySchool = staff.filter((s) =>
      matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
    );
    if (mode === 'teachers' || mode === 'performance') {
      return bySchool.filter((s) => s.category === 'Teaching');
    }
    return bySchool;
  }, [staff, activeSchoolId, activeBranchId, academicSession, mode]);

  const form = useForm<StaffFormValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      fullName: '',
      category: mode === 'all' ? 'Non-Teaching' : 'Teaching',
      designation: 'PGT Mathematics',
      department: 'Mathematics',
      qualification: 'M.Sc, B.Ed',
      experienceYears: 0,
      previousEmployer: '',
      previousDesignation: '',
      subjectsTaught: '',
      certifications: '',
      email: '',
      phone: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      address: '',
      joiningDate: dayjs().format('YYYY-MM-DD'),
      employmentType: 'Full-time',
      monthlySalaryInr: 68000,
    },
  });

  const onSubmit = (values: StaffFormValues) => {
    addStaff({
      schoolId: activeSchoolId,
      attendancePercent: 100,
      performanceScore: 90,
      status: 'Active',
      ...values,
    });
    toast.success(`Added ${values.fullName} to school directory`);
    form.reset();
    setModalOpen(false);
  };

  const columns: ColumnDef<StaffMember, unknown>[] = [
    {
      accessorKey: 'employeeCode',
      header: 'Emp Code',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.employeeCode}</span>,
    },
    {
      accessorKey: 'fullName',
      header: 'Name & Qualification',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.fullName}</p>
          <p className="text-xs text-slate-500">
            {row.original.designation} · {row.original.qualification}
          </p>
        </div>
      ),
    },
    { accessorKey: 'department', header: 'Department' },
    {
      accessorKey: 'attendancePercent',
      header: 'Attendance',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">{row.original.attendancePercent}%</span>
      ),
    },
    {
      accessorKey: 'performanceScore',
      header: 'Performance',
      cell: ({ row }) => (
        <div className="flex items-center gap-2 min-w-[110px]">
          <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#4F46E5]"
              style={{ width: `${row.original.performanceScore}%` }}
            />
          </div>
          <span className="font-mono text-xs tabular-nums">{row.original.performanceScore}%</span>
        </div>
      ),
    },
    {
      accessorKey: 'monthlySalaryInr',
      header: 'Monthly Salary',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums font-medium">
          {formatINR(row.original.monthlySalaryInr)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusText status={row.original.status} />,
    },
    {
      id: 'profile',
      header: 'Profile',
      enableSorting: false,
      cell: ({ row }) => (
        <Button variant="ghost" size="sm" onClick={() => setProfileStaffId(row.original.id)}>
          <Eye className="w-3.5 h-3.5" />
          <span>Profile</span>
        </Button>
      ),
    },
  ];

  const saveAnnualSnapshot = () => {
    if (!profileStaff) return;
    if (profileStaff.academicHistory?.some((record) => record.academicSession === academicSession)) {
      toast.error(`An annual record already exists for AY ${academicSession}.`);
      return;
    }

    updateStaff(profileStaff.id, {
      academicHistory: [
        ...(profileStaff.academicHistory || []),
        {
          academicSession,
          designation: profileStaff.designation,
          department: profileStaff.department,
          experienceYears: profileStaff.experienceYears,
          previousEmployer: profileStaff.previousEmployer,
          previousDesignation: profileStaff.previousDesignation,
          subjectsTaught: profileStaff.subjectsTaught,
          certifications: profileStaff.certifications,
          employmentType: profileStaff.employmentType,
          attendancePercent: profileStaff.attendancePercent,
          performanceScore: profileStaff.performanceScore,
          monthlySalaryInr: profileStaff.monthlySalaryInr,
          status: profileStaff.status,
        },
      ],
    });
    toast.success(`Saved ${profileStaff.fullName}'s record for AY ${academicSession}`);
  };

  const totalPayroll = list.reduce((sum, s) => sum + s.monthlySalaryInr, 0);
  const avgScore = list.length
    ? Math.round(list.reduce((sum, s) => sum + s.performanceScore, 0) / list.length)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          mode === 'performance'
            ? 'Teacher Performance Analytics'
            : mode === 'teachers'
              ? 'Teachers & Faculty Directory'
              : 'Staff, HR & Payroll Management'
        }
        subtitle="Faculty profiles, qualifications, payroll summary, attendance, and performance ratings"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv(
                  'staff_directory.csv',
                  ['Emp Code', 'Name', 'Category', 'Designation', 'Department', 'Monthly Salary INR', 'Performance %', 'Status'],
                  list.map((m) => [
                    m.employeeCode,
                    m.fullName,
                    m.category,
                    m.designation,
                    m.department,
                    m.monthlySalaryInr,
                    m.performanceScore,
                    m.status,
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
            {mode !== 'performance' && (
              <Button onClick={() => setModalOpen(true)}>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add {mode === 'teachers' ? 'Teacher' : 'Staff'}</span>
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Headcount" value={list.length} subtext="Active & on leave" />
        <StatCard label="Avg Performance Index" value={`${avgScore}%`} trend={{ text: 'Annual evaluation', positive: true }} />
        <StatCard label="Monthly Payroll" value={formatINR(totalPayroll)} subtext="Gross disbursement" />
        <StatCard
          label="Active On Duty"
          value={list.filter((s) => s.status === 'Active').length}
          subtext={`${list.filter((s) => s.status === 'On Leave').length} on approved leave`}
        />
      </div>

      <DataTable
        data={list}
        columns={columns}
        searchPlaceholder="Search by name, employee code, department, or designation…"
      />

      <Drawer
        open={Boolean(profileStaff)}
        onClose={() => setProfileStaffId(null)}
        title={profileStaff?.fullName || ''}
        subtitle={
          profileStaff
            ? `${profileStaff.employeeCode} · ${profileStaff.designation} · ${profileStaff.department}`
            : undefined
        }
      >
        {profileStaff && (
          <div className="space-y-5">
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Current Profile · AY {academicSession}
              </h3>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500">Qualification</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{profileStaff.qualification}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Joined</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{formatDate(profileStaff.joiningDate)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Prior Experience</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                    {profileStaff.experienceYears === undefined ? 'Not recorded' : `${profileStaff.experienceYears} years`}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Employment Type</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{profileStaff.employmentType || 'Not recorded'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Attendance</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 dark:text-white">{profileStaff.attendancePercent}%</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Performance</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 dark:text-white">{profileStaff.performanceScore}%</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Monthly Salary</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 dark:text-white">{formatINR(profileStaff.monthlySalaryInr)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status</dt>
                  <dd className="mt-0.5"><StatusText status={profileStaff.status} /></dd>
                </div>
              </dl>
              {(profileStaff.previousEmployer || profileStaff.subjectsTaught || profileStaff.certifications) && (
                <div className="space-y-2 text-xs">
                  {profileStaff.previousEmployer && (
                    <p className="text-slate-600 dark:text-slate-400">
                      <strong>Previous school:</strong> {profileStaff.previousEmployer}
                      {profileStaff.previousDesignation ? ` · ${profileStaff.previousDesignation}` : ''}
                    </p>
                  )}
                  {profileStaff.subjectsTaught && (
                    <p className="text-slate-600 dark:text-slate-400"><strong>Subjects:</strong> {profileStaff.subjectsTaught}</p>
                  )}
                  {profileStaff.certifications && (
                    <p className="text-slate-600 dark:text-slate-400"><strong>Certifications:</strong> {profileStaff.certifications}</p>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Academic Year History</h3>
              {profileStaff.academicHistory?.length ? (
                <div className="space-y-2">
                  {[...profileStaff.academicHistory]
                    .sort((a, b) => b.academicSession.localeCompare(a.academicSession))
                    .map((record) => (
                      <article
                        key={record.academicSession}
                        className="space-y-2 rounded-md border border-slate-200 dark:border-slate-800 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900 dark:text-white">AY {record.academicSession}</p>
                          <StatusText status={record.status} />
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">
                          {record.designation} · {record.department}
                        </p>
                        {record.experienceYears !== undefined && (
                          <p className="text-slate-600 dark:text-slate-400">
                            {record.experienceYears} years prior experience
                            {record.previousEmployer ? ` · ${record.previousEmployer}` : ''}
                          </p>
                        )}
                        <div className="grid grid-cols-3 gap-2 text-slate-500">
                          <p>Attendance <span className="font-mono text-slate-900 dark:text-white">{record.attendancePercent}%</span></p>
                          <p>Performance <span className="font-mono text-slate-900 dark:text-white">{record.performanceScore}%</span></p>
                          <p>Salary <span className="font-mono text-slate-900 dark:text-white">{formatINR(record.monthlySalaryInr)}</span></p>
                        </div>
                      </article>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No previous academic-year records are available yet.</p>
              )}
            </section>

            {mode !== 'performance' && (
              <Button
                variant="outline"
                onClick={saveAnnualSnapshot}
                disabled={profileStaff.academicHistory?.some(
                  (record) => record.academicSession === academicSession
                )}
              >
                Save AY {academicSession} Snapshot
              </Button>
            )}
          </div>
        )}
      </Drawer>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Onboard Staff / Teacher" size="lg">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Role & Employment Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Full Name</FieldLabel>
                <Input {...form.register('fullName')} placeholder="e.g. Ananya Deshpande" />
                <FieldError message={form.formState.errors.fullName?.message} />
              </div>
              <div>
                <FieldLabel required>Staff Category</FieldLabel>
                <Select {...form.register('category')}>
                  <option value="Teaching">Teaching</option>
                  <option value="Non-Teaching">Non-Teaching</option>
                </Select>
              </div>
              <div>
                <FieldLabel required>Designation</FieldLabel>
                <Input {...form.register('designation')} placeholder="e.g. TGT Science" />
                <FieldError message={form.formState.errors.designation?.message} />
              </div>
              <div>
                <FieldLabel required>Department</FieldLabel>
                <Input {...form.register('department')} placeholder="e.g. Physics & Chemistry" />
                <FieldError message={form.formState.errors.department?.message} />
              </div>
              <div>
                <FieldLabel required>Date of Joining</FieldLabel>
                <Input type="date" {...form.register('joiningDate')} />
                <FieldError message={form.formState.errors.joiningDate?.message} />
              </div>
              <div>
                <FieldLabel required>Employment Type</FieldLabel>
                <Select {...form.register('employmentType')}>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contract">Contract</option>
                  <option value="Visiting">Visiting</option>
                </Select>
              </div>
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Qualifications & Teaching Experience</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Highest Qualification</FieldLabel>
                <Input {...form.register('qualification')} placeholder="e.g. M.Sc Mathematics, B.Ed" />
                <FieldError message={form.formState.errors.qualification?.message} />
              </div>
              <div>
                <FieldLabel required>Prior Experience (years)</FieldLabel>
                <Input type="number" min={0} max={60} {...form.register('experienceYears', { valueAsNumber: true })} />
                <FieldError message={form.formState.errors.experienceYears?.message} />
              </div>
              <div>
                <FieldLabel>Previous School / Employer</FieldLabel>
                <Input {...form.register('previousEmployer')} />
              </div>
              <div>
                <FieldLabel>Previous Designation</FieldLabel>
                <Input {...form.register('previousDesignation')} />
              </div>
              <div>
                <FieldLabel>Subjects / Areas Taught</FieldLabel>
                <Textarea rows={2} {...form.register('subjectsTaught')} placeholder="e.g. Mathematics, Algebra, Statistics" />
              </div>
              <div>
                <FieldLabel>Certifications & Professional Training</FieldLabel>
                <Textarea rows={2} {...form.register('certifications')} placeholder="e.g. B.Ed, CTET, first-aid training" />
              </div>
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Contacts & Compensation</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Work Email</FieldLabel>
                <Input type="email" {...form.register('email')} placeholder="faculty@school.edu.in" />
                <FieldError message={form.formState.errors.email?.message} />
              </div>
              <div>
                <FieldLabel required>Phone</FieldLabel>
                <Input type="tel" {...form.register('phone')} placeholder="+91 98112 33445" />
                <FieldError message={form.formState.errors.phone?.message} />
              </div>
              <div>
                <FieldLabel>Emergency Contact Name</FieldLabel>
                <Input {...form.register('emergencyContactName')} />
              </div>
              <div>
                <FieldLabel>Emergency Contact Phone</FieldLabel>
                <Input type="tel" {...form.register('emergencyContactPhone')} />
                <FieldError message={form.formState.errors.emergencyContactPhone?.message} />
              </div>
              <div>
                <FieldLabel required>Monthly Salary (INR)</FieldLabel>
                <Input type="number" min={5000} {...form.register('monthlySalaryInr', { valueAsNumber: true })} />
                <FieldError message={form.formState.errors.monthlySalaryInr?.message} />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel>Address</FieldLabel>
                <Textarea rows={2} {...form.register('address')} />
              </div>
            </div>
          </section>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Staff Member</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * PRINCIPAL LEAVE APPROVALS
 * ========================================================================== */
function LeavesApprovalView() {
  const { leaves, activeSchoolId, activeBranchId, academicSession, updateLeaveStatus, addLeaveRequest } = useErpShallow((s) => ({
    leaves: s.leaves,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    updateLeaveStatus: s.updateLeaveStatus,
    addLeaveRequest: s.addLeaveRequest,
  }));
  const [modalOpen, setModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState('');
  const [role, setRole] = useState<LeaveRequest['applicantRole']>('Teacher');
  const [dept, setDept] = useState('Mathematics');
  const [leaveType, setLeaveType] = useState<LeaveRequest['leaveType']>('Casual Leave');
  const [fromDate, setFromDate] = useState(dayjs().add(2, 'day').format('YYYY-MM-DD'));
  const [toDate, setToDate] = useState(dayjs().add(3, 'day').format('YYYY-MM-DD'));
  const [reason, setReason] = useState('');

  const list = leaves.filter((l) =>
    matchesSchoolScope(l, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
  );

  const columns: ColumnDef<LeaveRequest, unknown>[] = [
    {
      accessorKey: 'applicantName',
      header: 'Applicant',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.applicantName}</p>
          <p className="text-xs text-slate-500">
            {row.original.applicantRole} · {row.original.departmentOrClass}
          </p>
        </div>
      ),
    },
    { accessorKey: 'leaveType', header: 'Leave Type' },
    {
      id: 'dates',
      header: 'Duration',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {formatDate(row.original.fromDate)} – {formatDate(row.original.toDate)}
        </span>
      ),
    },
    {
      accessorKey: 'reason',
      header: 'Reason',
      cell: ({ row }) => <span className="text-xs text-slate-600 dark:text-slate-400">{row.original.reason}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusText status={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Decision',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.status === 'Pending' ? (
          <div className="flex items-center gap-1.5">
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                updateLeaveStatus(row.original.id, 'Approved');
                toast.success(`Approved leave for ${row.original.applicantName}`);
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Approve</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                updateLeaveStatus(row.original.id, 'Rejected');
                toast.error(`Rejected leave for ${row.original.applicantName}`);
              }}
            >
              <X className="w-3.5 h-3.5" />
              <span>Reject</span>
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Finalized</span>
        ),
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicantName.trim() || !reason.trim()) return;
    addLeaveRequest({
      schoolId: activeSchoolId,
      applicantName: applicantName.trim(),
      applicantRole: role,
      departmentOrClass: dept,
      leaveType,
      fromDate,
      toDate,
      reason: reason.trim(),
      status: 'Pending',
    });
    toast.success('Leave application submitted');
    setApplicantName('');
    setReason('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Approvals & Staff Absence Queue"
        subtitle="Review, approve, or decline faculty, non-teaching staff, and student leave applications"
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Log Leave Request</span>
          </Button>
        }
      />

      <DataTable data={list} columns={columns} searchPlaceholder="Search applicant, department, or leave type…" />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Submit Leave Request" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Applicant Name</FieldLabel>
              <Input value={applicantName} onChange={(e) => setApplicantName(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Role</FieldLabel>
              <Select value={role} onChange={(e) => setRole(e.target.value as LeaveRequest['applicantRole'])}>
                <option value="Teacher">Teacher</option>
                <option value="Non-Teaching Staff">Non-Teaching Staff</option>
                <option value="Student">Student</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Department / Class</FieldLabel>
              <Input value={dept} onChange={(e) => setDept(e.target.value)} />
            </div>
            <div>
              <FieldLabel>Leave Type</FieldLabel>
              <Select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequest['leaveType'])}
              >
                <option value="Casual Leave">Casual Leave</option>
                <option value="Medical Leave">Medical Leave</option>
                <option value="Earned Leave">Earned Leave</option>
                <option value="Duty Leave">Duty Leave</option>
              </Select>
            </div>
            <div>
              <FieldLabel>From Date</FieldLabel>
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div>
              <FieldLabel>To Date</FieldLabel>
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
          </div>
          <div>
            <FieldLabel required>Reason</FieldLabel>
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * PARENT COMPLAINTS & GRIEVANCES
 * ========================================================================== */
function ComplaintsView() {
  const { complaints, activeSchoolId, activeBranchId, academicSession, updateComplaintStatus } = useErpShallow((s) => ({
    complaints: s.complaints,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    updateComplaintStatus: s.updateComplaintStatus,
  }));
  const [activeComplaint, setActiveComplaint] = useState<ParentComplaint | null>(null);
  const [note, setNote] = useState('');

  const list = complaints.filter((c) =>
    matchesSchoolScope(c, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
  );

  const columns: ColumnDef<ParentComplaint, unknown>[] = [
    {
      accessorKey: 'ticketNo',
      header: 'Ticket',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.ticketNo}</span>,
    },
    {
      accessorKey: 'subject',
      header: 'Complaint & Parent',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.subject}</p>
          <p className="text-xs text-slate-500">
            {row.original.parentName} (Parent of {row.original.studentName}, {row.original.className})
          </p>
        </div>
      ),
    },
    { accessorKey: 'category', header: 'Category' },
    {
      accessorKey: 'priority',
      header: 'Priority',
      cell: ({ row }) => <StatusText status={row.original.priority} />,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusText status={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Action',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setActiveComplaint(row.original);
            setNote(row.original.resolutionNote || '');
          }}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Respond</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Complaints & Escalations"
        subtitle="Track, respond to, and resolve guardian grievances across transport, academics, and facilities"
      />
      <DataTable data={list} columns={columns} searchPlaceholder="Search ticket, parent, student, or subject…" />

      <Modal
        open={Boolean(activeComplaint)}
        onClose={() => setActiveComplaint(null)}
        title={activeComplaint ? `Grievance ${activeComplaint.ticketNo}` : ''}
        description={activeComplaint?.subject}
        size="md"
      >
        {activeComplaint && (
          <div className="space-y-4">
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p>
                <strong>Raised By:</strong> {activeComplaint.parentName} (Student: {activeComplaint.studentName},{' '}
                {activeComplaint.className})
              </p>
              <p>
                <strong>Category:</strong> {activeComplaint.category} · <strong>Date:</strong>{' '}
                {formatDate(activeComplaint.date)}
              </p>
            </div>
            <div>
              <FieldLabel>Principal Resolution Note</FieldLabel>
              <Textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Document action taken or instructions given to department head…"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                onClick={() => {
                  updateComplaintStatus(activeComplaint.id, 'In Progress', note);
                  toast.info('Complaint marked In Progress');
                  setActiveComplaint(null);
                }}
              >
                Mark In Progress
              </Button>
              <Button
                variant="success"
                onClick={() => {
                  updateComplaintStatus(activeComplaint.id, 'Resolved', note);
                  toast.success('Complaint marked Resolved');
                  setActiveComplaint(null);
                }}
              >
                Mark Resolved
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 11: TRANSPORT MANAGEMENT + DEMO GPS TRACKING INTERFACE
 * ========================================================================== */
function TransportView() {
  const { routes, activeSchoolId, activeBranchId, addTransportRoute } = useErpShallow((s) => ({
    routes: s.routes,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    addTransportRoute: s.addTransportRoute,
  }));
  const schoolRoutes = routes.filter((r) =>
    matchesSchoolScope(r, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession: '' })
  );
  const [selectedRouteId, setSelectedRouteId] = useState(schoolRoutes[0]?.id || '');
  const [modalOpen, setModalOpen] = useState(false);

  const [code, setCode] = useState('RT-09');
  const [name, setName] = useState('');
  const [busNumber, setBusNumber] = useState('DL-1PC-8821');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [stopsCsv, setStopsCsv] = useState('Sector 14 Gate, Metro Station, Main Market, School Campus');
  const [monthlyFee, setMonthlyFee] = useState(2800);

  const activeRoute = schoolRoutes.find((r) => r.id === selectedRouteId) || schoolRoutes[0];

  const handleAddRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !driverName.trim()) return;
    addTransportRoute({
      schoolId: activeSchoolId,
      routeCode: code,
      routeName: name.trim(),
      busNumber,
      driverName: driverName.trim(),
      driverPhone: driverPhone || '+91 98100 00000',
      stops: stopsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      assignedStudents: 0,
      capacity: 42,
      monthlyFeeInr: monthlyFee,
      maintenanceStatus: 'Good',
      gpsDemoCoords: { lat: 28.5921, lng: 77.046, speedKmh: 34, nextStop: stopsCsv.split(',')[0] || 'Main Gate' },
    });
    toast.success(`Transport route ${code} added`);
    setName('');
    setDriverName('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Transport & Fleet Management"
        subtitle="Routes, pickup stops, drivers, vehicle maintenance, transport fees, and GPS tracking interface"
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Bus Route</span>
          </Button>
        }
      />

      <DemoNotice>
        <strong>GPS Telemetry Demo Mode:</strong> Live bus coordinates, speed, and next-stop ETAs displayed below are simulated sample telemetry for frontend demonstration without an active IoT/GPS hardware feed.
      </DemoNotice>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {schoolRoutes.map((rt) => (
            <Card
              key={rt.id}
              className={`p-5 cursor-pointer transition-colors ${
                activeRoute?.id === rt.id ? 'border-[#4F46E5]' : ''
              }`}
            >
              <div
                onClick={() => setSelectedRouteId(rt.id)}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Bus className="w-4 h-4 text-[#4F46E5]" />
                      <span>
                        {rt.routeCode} · {rt.routeName}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono">
                      Bus {rt.busNumber} · Driver: {rt.driverName} ({rt.driverPhone})
                    </p>
                  </div>
                  <StatusText status={rt.maintenanceStatus} />
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-medium text-slate-900 dark:text-white">Stops: </span>
                  {rt.stops.join(' → ')}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    Occupancy: {rt.assignedStudents} / {rt.capacity} seats
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    Transport Fee: {formatINR(rt.monthlyFeeInr)}/mo
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#4F46E5]" />
              <span>GPS Tracker (Demo)</span>
            </h3>
            <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">Simulated</span>
          </div>
          {activeRoute && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="font-medium text-slate-900 dark:text-white">
                  {activeRoute.routeCode} — {activeRoute.busNumber}
                </p>
                <p className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  Lat {activeRoute.gpsDemoCoords.lat.toFixed(4)}° N, Lng{' '}
                  {activeRoute.gpsDemoCoords.lng.toFixed(4)}° E
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-slate-500">Speed</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-white">
                      {activeRoute.gpsDemoCoords.speedKmh} km/h
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Next Stop</p>
                    <p className="font-medium text-slate-900 dark:text-white">
                      {activeRoute.gpsDemoCoords.nextStop}
                    </p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <p className="font-medium text-slate-700 dark:text-slate-300">Route Checkpoints</p>
                {activeRoute.stops.map((st, idx) => (
                  <div key={st} className="flex items-center gap-2.5 text-slate-600 dark:text-slate-400">
                    <span className="w-5 h-5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-[#4F46E5] dark:text-indigo-300 font-mono text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span>{st}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Transport Route" size="md">
        <form onSubmit={handleAddRoute} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Route Code</FieldLabel>
              <Input value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
            <div>
              <FieldLabel required>Bus Registration No</FieldLabel>
              <Input value={busNumber} onChange={(e) => setBusNumber(e.target.value)} required />
            </div>
          </div>
          <div>
            <FieldLabel required>Route Name</FieldLabel>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rohini – Pitampura Express" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Driver Name</FieldLabel>
              <Input value={driverName} onChange={(e) => setDriverName(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Driver Phone</FieldLabel>
              <Input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder="+91 98111 22334" />
            </div>
          </div>
          <div>
            <FieldLabel>Stops (comma separated)</FieldLabel>
            <Textarea rows={2} value={stopsCsv} onChange={(e) => setStopsCsv(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Monthly Transport Fee (INR)</FieldLabel>
            <Input type="number" value={monthlyFee} onChange={(e) => setMonthlyFee(Number(e.target.value))} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Route</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 12: LIBRARY MANAGEMENT
 * ========================================================================== */
function LibraryView() {
  const { books, students, activeSchoolId, activeBranchId, academicSession, addLibraryBook, toggleBookIssue } = useErpShallow(
    (s) => ({
      books: s.books,
      students: s.students,
      activeSchoolId: s.activeSchoolId,
      activeBranchId: s.activeBranchId,
      academicSession: s.academicSession,
      addLibraryBook: s.addLibraryBook,
      toggleBookIssue: s.toggleBookIssue,
    })
  );
  const schoolBooks = books.filter((b) =>
    matchesSchoolScope(b, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession: '' })
  );
  const schoolStudents = students.filter(
    (s) =>
      matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession }) &&
      s.status === 'Active'
  );

  const [addOpen, setAddOpen] = useState(false);
  const [issueBook, setIssueBook] = useState<LibraryBook | null>(null);
  const [borrower, setBorrower] = useState(schoolStudents[0]?.fullName || 'Aarav Sharma');

  const [isbn, setIsbn] = useState('978-93-5283-100-4');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<LibraryBook['category']>('Textbook');
  const [copies, setCopies] = useState(10);

  const columns: ColumnDef<LibraryBook, unknown>[] = [
    {
      accessorKey: 'isbn',
      header: 'ISBN',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.isbn}</span>,
    },
    {
      accessorKey: 'title',
      header: 'Book Title & Author',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.title}</p>
          <p className="text-xs text-slate-500">
            {row.original.author} · {row.original.category}
          </p>
        </div>
      ),
    },
    {
      id: 'copies',
      header: 'Availability',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.availableCopies} / {row.original.totalCopies} available
        </span>
      ),
    },
    {
      accessorKey: 'issuedTo',
      header: 'Current Borrower',
      cell: ({ row }) =>
        row.original.issuedTo ? (
          <div className="text-xs">
            <p className="font-medium text-slate-900 dark:text-white">{row.original.issuedTo}</p>
            <p className="text-slate-500 font-mono">Due {formatDate(row.original.dueDate || '')}</p>
          </div>
        ) : (
          <StatusText status="Available" />
        ),
    },
    {
      accessorKey: 'fineInr',
      header: 'Overdue Fine',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.fineInr > 0 ? formatINR(row.original.fineInr) : '₹0'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Action',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.issuedTo ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              toggleBookIssue(row.original.id);
              toast.success(`Returned "${row.original.title}" to library shelf`);
            }}
          >
            Mark Returned
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => setIssueBook(row.original)}>
            <BookMarked className="w-3.5 h-3.5" />
            <span>Issue</span>
          </Button>
        ),
    },
  ];

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    addLibraryBook({
      schoolId: activeSchoolId,
      isbn,
      title: title.trim(),
      author: author.trim(),
      category,
      totalCopies: copies,
      availableCopies: copies,
      fineInr: 0,
    });
    toast.success(`Added "${title.trim()}" to library catalogue`);
    setTitle('');
    setAuthor('');
    setAddOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Catalogue & Circulation"
        subtitle="Manage ISBN inventory, student/faculty issue & return, due dates, and late fines"
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Book</span>
          </Button>
        }
      />

      <DataTable data={schoolBooks} columns={columns} searchPlaceholder="Search by title, author, ISBN, or borrower…" />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Catalogue New Book" size="md">
        <form onSubmit={handleAddBook} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>ISBN</FieldLabel>
              <Input value={isbn} onChange={(e) => setIsbn(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as LibraryBook['category'])}
              >
                <option value="Textbook">Textbook</option>
                <option value="Reference">Reference</option>
                <option value="Science">Science</option>
                <option value="Literature">Literature</option>
                <option value="Competitive Exam">Competitive Exam</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel required>Book Title</FieldLabel>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Author / Publisher</FieldLabel>
              <Input value={author} onChange={(e) => setAuthor(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Total Copies</FieldLabel>
              <Input type="number" min={1} value={copies} onChange={(e) => setCopies(Number(e.target.value))} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add to Catalogue</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(issueBook)}
        onClose={() => setIssueBook(null)}
        title="Issue Book to Student"
        description={issueBook?.title}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel>Select Borrower</FieldLabel>
            <Select value={borrower} onChange={(e) => setBorrower(e.target.value)}>
              {schoolStudents.map((st) => (
                <option key={st.id} value={`${st.fullName} (${st.className}-${st.section})`}>
                  {st.fullName} ({st.className}-{st.section})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setIssueBook(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (issueBook) {
                  toggleBookIssue(issueBook.id, borrower);
                  toast.success(`Issued "${issueBook.title}" to ${borrower} (14-day due date)`);
                  setIssueBook(null);
                }
              }}
            >
              Confirm Issue
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 13: INVENTORY & ASSET MANAGEMENT
 * ========================================================================== */
function InventoryView() {
  const { inventory, activeSchoolId, activeBranchId, addInventoryItem } = useErpShallow((s) => ({
    inventory: s.inventory,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    addInventoryItem: s.addInventoryItem,
  }));
  const items = inventory.filter((i) =>
    matchesSchoolScope(i, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession: '' })
  );
  const [modalOpen, setModalOpen] = useState(false);

  const [sku, setSku] = useState('INV-LAB-109');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryItem['category']>('Lab Equipment');
  const [qty, setQty] = useState(15);
  const [reorder, setReorder] = useState(5);
  const [supplier, setSupplier] = useState('');
  const [unitCost, setUnitCost] = useState(4200);
  const [allocatedTo, setAllocatedTo] = useState('Senior Chemistry Lab');

  const columns: ColumnDef<InventoryItem, unknown>[] = [
    {
      accessorKey: 'sku',
      header: 'SKU',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>,
    },
    {
      accessorKey: 'name',
      header: 'Asset / Stock Item',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.name}</p>
          <p className="text-xs text-slate-500">
            {row.original.category} · {row.original.allocatedTo}
          </p>
        </div>
      ),
    },
    { accessorKey: 'supplier', header: 'Supplier' },
    {
      accessorKey: 'quantity',
      header: 'Stock Qty',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.quantity} (min {row.original.reorderLevel})
        </span>
      ),
    },
    {
      accessorKey: 'unitCostInr',
      header: 'Unit Cost',
      cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{formatINR(row.original.unitCostInr)}</span>,
    },
    {
      accessorKey: 'condition',
      header: 'Status',
      cell: ({ row }) => <StatusText status={row.original.condition} />,
    },
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !supplier.trim()) return;
    addInventoryItem({
      schoolId: activeSchoolId,
      sku,
      name: name.trim(),
      category,
      quantity: qty,
      reorderLevel: reorder,
      supplier: supplier.trim(),
      unitCostInr: unitCost,
      allocatedTo,
      lastPurchased: dayjs().format('YYYY-MM-DD'),
      condition: qty <= reorder ? 'Low Stock' : 'Good',
    });
    toast.success(`Added ${name.trim()} to campus inventory`);
    setName('');
    setSupplier('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Inventory & Asset Register"
        subtitle="Track smart-class IT hardware, lab equipment, stationery stock, suppliers, and reorder levels"
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Package className="w-3.5 h-3.5" />
            <span>Add Inventory Item</span>
          </Button>
        }
      />

      <DataTable data={items} columns={columns} searchPlaceholder="Search SKU, item name, supplier, or lab…" />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Inventory Item" size="md">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>SKU</FieldLabel>
              <Input value={sku} onChange={(e) => setSku(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as InventoryItem['category'])}
              >
                <option value="IT & Smart Class">IT & Smart Class</option>
                <option value="Lab Equipment">Lab Equipment</option>
                <option value="Stationery">Stationery</option>
                <option value="Furniture">Furniture</option>
                <option value="Sports">Sports</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel required>Item Name</FieldLabel>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel>Quantity</FieldLabel>
              <Input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Reorder Level</FieldLabel>
              <Input type="number" min={1} value={reorder} onChange={(e) => setReorder(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Unit Cost (INR)</FieldLabel>
              <Input type="number" min={10} value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Supplier</FieldLabel>
              <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Allocated Department</FieldLabel>
              <Input value={allocatedTo} onChange={(e) => setAllocatedTo(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Item</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 14: COMMUNICATION (ANNOUNCEMENTS, CIRCULARS, SMS/WHATSAPP/EMAIL DEMO)
 * ========================================================================== */
function CommunicationView() {
  const { notices, user, activeSchoolId, activeBranchId, academicSession, publishNotice } = useErpShallow((s) => ({
    notices: s.notices,
    user: s.user,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    publishNotice: s.publishNotice,
  }));
  const schoolNotices = notices.filter((n) =>
    matchesSchoolScope(n, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
  );

  const [filter, setFilter] = useState<'ALL' | CommunicationNotice['type']>('ALL');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CommunicationNotice['type']>('Announcement');
  const [audience, setAudience] = useState<CommunicationNotice['audience']>('All Parents & Staff');
  const [channel, setChannel] = useState<CommunicationNotice['channel']>('Portal Notice');
  const [body, setBody] = useState('');

  const filtered =
    filter === 'ALL' ? schoolNotices : schoolNotices.filter((n) => n.type === filter);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    publishNotice({
      schoolId: activeSchoolId,
      title: title.trim(),
      type,
      audience,
      channel,
      author: user?.name || 'School Admin',
      body: body.trim(),
    });
    toast.success(`Published "${title.trim()}" via ${channel}`);
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication, Announcements & Circulars"
        subtitle="Broadcast institutional circulars, exam notices, and event reminders across Portal, SMS, WhatsApp, and Email"
      />

      <DemoNotice>
        <strong>Demo Dispatch Mode:</strong> SMS, WhatsApp, and Email channels simulate message dispatch inside the frontend ERP. No external telecom or WhatsApp Business API credits are consumed.
      </DemoNotice>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#4F46E5]" />
            <span>Compose Broadcast</span>
          </h3>
          <form onSubmit={handlePublish} className="space-y-3">
            <div>
              <FieldLabel required>Subject / Headline</FieldLabel>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Winter Uniform Transition Circular"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel>Type</FieldLabel>
                <Select
                  value={type}
                  onChange={(e) => setType(e.target.value as CommunicationNotice['type'])}
                >
                  <option value="Announcement">Announcement</option>
                  <option value="Circular">Circular</option>
                  <option value="Notice">Notice</option>
                  <option value="Event">Event</option>
                </Select>
              </div>
              <div>
                <FieldLabel>Channel</FieldLabel>
                <Select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as CommunicationNotice['channel'])}
                >
                  <option value="Portal Notice">Portal Notice</option>
                  <option value="SMS (Demo)">SMS (Demo)</option>
                  <option value="WhatsApp (Demo)">WhatsApp (Demo)</option>
                  <option value="Email (Demo)">Email (Demo)</option>
                </Select>
              </div>
            </div>
            <div>
              <FieldLabel>Target Audience</FieldLabel>
              <Select
                value={audience}
                onChange={(e) => setAudience(e.target.value as CommunicationNotice['audience'])}
              >
                <option value="All Parents & Staff">All Parents & Staff</option>
                <option value="Teachers Only">Teachers Only</option>
                <option value="Class 10 & 12 Parents">Class 10 & 12 Parents</option>
                <option value="Transport Users">Transport Users</option>
              </Select>
            </div>
            <div>
              <FieldLabel required>Message Body</FieldLabel>
              <Textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write circular details, dates, and instructions…"
                required
              />
            </div>
            <Button type="submit" className="w-full">
              <Send className="w-3.5 h-3.5" />
              <span>Publish Notice</span>
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          <SegmentedTabs
            value={filter}
            onChange={setFilter}
            tabs={[
              { id: 'ALL', label: 'All Broadcasts', count: schoolNotices.length },
              { id: 'Announcement', label: 'Announcements' },
              { id: 'Circular', label: 'Circulars' },
              { id: 'Notice', label: 'Notices' },
              { id: 'Event', label: 'Events' },
            ]}
          />

          <div className="space-y-3">
            {filtered.map((n) => (
              <Card key={n.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <StatusText status={n.type} />
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-400">{n.audience}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-[#4F46E5] dark:text-indigo-400">{n.channel}</span>
                  </div>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {formatDate(n.publishedDate)}
                  </span>
                </div>
                <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {n.title}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{n.body}</p>
                <p className="text-[11px] text-slate-500 pt-1">Published by {n.author}</p>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
