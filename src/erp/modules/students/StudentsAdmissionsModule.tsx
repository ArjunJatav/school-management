import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import {
  Award,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  IdCard,
  Plus,
  Printer,
  Square,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { PermissionGuard } from '../../config/permissions';
import type { AdmissionApplication, ErpRoute, StudentRecord } from '../../types';
import {
  Button,
  Card,
  ConfirmDialog,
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

const INDIAN_CLASSES = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

const STREAMS: StudentRecord['stream'][] = [
  'General',
  'Science (PCM)',
  'Science (PCB)',
  'Commerce',
  'Arts / Humanities',
  'Vocational',
];

const STUDENT_DOCUMENTS: { key: keyof AdmissionApplication['documents']; label: string }[] = [
  { key: 'birthCertificate', label: 'Birth certificate' },
  { key: 'transferCertificate', label: 'Transfer certificate' },
  { key: 'aadhaarCopy', label: 'Aadhaar copy received' },
  { key: 'previousMarksheet', label: 'Previous class marksheet' },
];

const admissionSchema = z.object({
  studentName: z.string().min(2, 'Enter student full name'),
  applyingClass: z.string().min(1, 'Select applying class'),
  stream: z.string().min(1, 'Select stream'),
  guardianName: z.string().min(2, 'Enter parent/guardian name'),
  guardianPhone: z.string().min(10, 'Enter valid 10-digit phone'),
  guardianEmail: z.string().email('Enter valid email address'),
  previousSchool: z.string().min(2, 'Enter previous school or N/A'),
  source: z.enum(['Online Portal', 'Walk-In Enquiry', 'Referral']),
});

type AdmissionFormValues = z.infer<typeof admissionSchema>;

const optionalPhoneSchema = z
  .string()
  .refine((value) => !value || value.replace(/\D/g, '').length >= 10, 'Enter a valid phone number');

const studentSchema = z.object({
  fullName: z.string().min(2, 'Enter student full name'),
  rollNo: z.string().min(1, 'Enter roll number'),
  gender: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().min(4, 'Enter date of birth'),
  bloodGroup: z.string().min(1, 'Select blood group'),
  nationality: z.string().optional(),
  motherTongue: z.string().optional(),
  admissionDate: z.string().optional(),
  className: z.string().min(1, 'Select class'),
  section: z.string().min(1, 'Select section'),
  stream: z.enum([
    'General',
    'Science (PCM)',
    'Science (PCB)',
    'Commerce',
    'Arts / Humanities',
    'Vocational',
  ]),
  previousClass: z.string().optional(),
  transferCertificateNo: z.string().optional(),
  fatherName: z.string().optional(),
  motherName: z.string().optional(),
  guardianName: z.string().min(2, 'Enter guardian name'),
  guardianRelation: z.string().min(2, 'Enter relationship'),
  guardianPhone: z.string().min(10, 'Enter valid phone number'),
  guardianEmail: z.string().email('Enter valid email'),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: optionalPhoneSchema,
  address: z.string().min(4, 'Enter residential address'),
  permanentAddress: z.string().optional(),
  city: z.string().min(2, 'Enter city'),
  state: z.string().min(2, 'Enter state'),
  postalCode: z.string().regex(/^\d{6}$|^$/, 'Enter a valid 6-digit PIN code'),
  previousSchool: z.string().min(2, 'Enter previous school'),
  medicalInfo: z.string().min(2, 'Enter medical / emergency notes'),
  doctorName: z.string().optional(),
  doctorPhone: optionalPhoneSchema,
  transportRouteId: z.string().optional(),
  documents: z.object({
    birthCertificate: z.boolean(),
    transferCertificate: z.boolean(),
    aadhaarCopy: z.boolean(),
    previousMarksheet: z.boolean(),
  }),
});

type StudentFormValues = z.infer<typeof studentSchema>;

function emptyStudentFormValues(city: string, state: string, rollNo = ''): StudentFormValues {
  return {
    fullName: '',
    rollNo,
    gender: 'Female',
    dob: '',
    bloodGroup: 'O+',
    nationality: 'Indian',
    motherTongue: '',
    admissionDate: dayjs().format('YYYY-MM-DD'),
    className: 'Class 1',
    section: 'A',
    stream: 'General',
    previousClass: '',
    transferCertificateNo: '',
    fatherName: '',
    motherName: '',
    guardianName: '',
    guardianRelation: 'Father',
    guardianPhone: '',
    guardianEmail: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    address: '',
    permanentAddress: '',
    city,
    state,
    postalCode: '',
    previousSchool: 'N/A',
    medicalInfo: 'No known allergies',
    doctorName: '',
    doctorPhone: '',
    transportRouteId: '',
    documents: {
      birthCertificate: false,
      transferCertificate: false,
      aadhaarCopy: false,
      previousMarksheet: false,
    },
  };
}

function studentToFormValues(student: StudentRecord): StudentFormValues {
  const documentStatus = student.documents || {
    birthCertificate: student.documentsVerified,
    transferCertificate: student.documentsVerified,
    aadhaarCopy: student.documentsVerified,
    previousMarksheet: student.documentsVerified,
  };

  return {
    fullName: student.fullName,
    rollNo: student.rollNo,
    gender: student.gender,
    dob: student.dob,
    bloodGroup: student.bloodGroup,
    nationality: student.nationality || 'Indian',
    motherTongue: student.motherTongue || '',
    admissionDate: student.admissionDate || '',
    className: student.className,
    section: student.section,
    stream: student.stream,
    previousClass: student.previousClass || '',
    transferCertificateNo: student.transferCertificateNo || '',
    fatherName: student.fatherName || '',
    motherName: student.motherName || '',
    guardianName: student.guardianName,
    guardianRelation: student.guardianRelation,
    guardianPhone: student.guardianPhone,
    guardianEmail: student.guardianEmail,
    emergencyContactName: student.emergencyContactName || '',
    emergencyContactPhone: student.emergencyContactPhone || '',
    address: student.address,
    permanentAddress: student.permanentAddress || '',
    city: student.city,
    state: student.state,
    postalCode: student.postalCode || '',
    previousSchool: student.previousSchool,
    medicalInfo: student.medicalInfo,
    doctorName: student.doctorName || '',
    doctorPhone: student.doctorPhone || '',
    transportRouteId: student.transportRouteId || '',
    documents: documentStatus,
  };
}

export function StudentsAdmissionsModule({ route }: { route: ErpRoute }) {
  if (route === 'school-profile') return <SchoolProfileView />;
  if (route === 'admissions') return <AdmissionsView />;
  if (route === 'certificates') return <CertificatesView />;
  return <StudentsDirectoryView isPrincipalView={route === 'principal-progress'} />;
}

/* ============================================================================
 * MODULE 1: SCHOOL PROFILE, BRANCHES, WORKING DAYS & HOLIDAYS
 * ========================================================================== */
function SchoolProfileView() {
  const {
    schools,
    boards,
    states,
    activeSchoolId,
    updateSchoolProfile,
    academicSession,
  } = useErpShallow((s) => ({
    schools: s.schools,
    boards: s.boards,
    states: s.states,
    activeSchoolId: s.activeSchoolId,
    updateSchoolProfile: s.updateSchoolProfile,
    academicSession: s.academicSession,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const [name, setName] = useState(school.name);
  const [boardId, setBoardId] = useState(school.boardId);
  const [stateName, setStateName] = useState(school.state);
  const [city, setCity] = useState(school.city);
  const [medium, setMedium] = useState(school.mediumOfInstruction);
  const [affiliationNumber, setAffiliationNumber] = useState(school.affiliationNumber);
  const [udiseCode, setUdiseCode] = useState(school.udiseCode);
  const [principalName, setPrincipalName] = useState(school.principalName);
  const [phone, setPhone] = useState(school.phone);
  const [workingDays, setWorkingDays] = useState<string[]>(school.workingDays);
  const [holidayTitle, setHolidayTitle] = useState('');
  const [holidayDate, setHolidayDate] = useState(dayjs().add(15, 'day').format('YYYY-MM-DD'));
  const [holidayType, setHolidayType] = useState<'National' | 'State' | 'School'>('School');
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState(school.city);
  const [newBranchAddress, setNewBranchAddress] = useState('');

  const allDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const toggleWorkingDay = (day: string) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedBoard = boards.find((b) => b.id === boardId);
    updateSchoolProfile(school.id, {
      name,
      boardId,
      boardName: selectedBoard?.code || school.boardName,
      state: stateName,
      city,
      mediumOfInstruction: medium,
      affiliationNumber,
      udiseCode,
      principalName,
      phone,
      workingDays,
    });
    toast.success('School profile & institutional configuration updated');
  };

  const handleAddHoliday = () => {
    if (!holidayTitle.trim() || !holidayDate) {
      toast.error('Enter holiday title and date');
      return;
    }
    updateSchoolProfile(school.id, {
      holidays: [...school.holidays, { title: holidayTitle.trim(), date: holidayDate, type: holidayType }],
    });
    setHolidayTitle('');
    toast.success('Holiday added to institutional calendar');
  };

  const handleAddBranch = () => {
    if (!newBranchName.trim() || !newBranchAddress.trim()) {
      toast.error('Provide branch name and address');
      return;
    }
    updateSchoolProfile(school.id, {
      branches: [
        ...school.branches,
        {
          id: `BR-${Math.floor(100 + Math.random() * 899)}`,
          name: newBranchName.trim(),
          city: newBranchCity.trim() || school.city,
          address: newBranchAddress.trim(),
          studentCount: 0,
        },
      ],
    });
    setNewBranchName('');
    setNewBranchAddress('');
    setBranchModalOpen(false);
    toast.success('New campus branch registered');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Profile & Campuses"
        subtitle={`${school.code} · Affiliation ${school.affiliationNumber} · Academic Session ${academicSession}`}
        actions={
          <Button variant="outline" onClick={() => setBranchModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Branch</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Education Board" value={school.boardName} subtext={school.schoolType} />
        <StatCard label="Active Campuses" value={school.branches.length} subtext={`${school.city}, ${school.state}`} />
        <StatCard label="UDISE+ Code" value={school.udiseCode} subtext="Unified District Info" />
        <StatCard label="Working Days" value={`${workingDays.length} / wk`} subtext={workingDays.join(', ')} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Institutional Identity & Affiliation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                State, education board, medium of instruction, and official UDISE+ credentials
              </p>
            </div>
            <StatusText status={school.status} />
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>School Name</FieldLabel>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <FieldLabel required>Principal / Head of School</FieldLabel>
                <Input value={principalName} onChange={(e) => setPrincipalName(e.target.value)} required />
              </div>
              <div>
                <FieldLabel required>Education Board</FieldLabel>
                <Select value={boardId} onChange={(e) => setBoardId(e.target.value)}>
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel required>Indian State / UT</FieldLabel>
                <Select value={stateName} onChange={(e) => setStateName(e.target.value)}>
                  {states.map((st) => (
                    <option key={st.code} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>City / District</FieldLabel>
                <Input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <FieldLabel>Medium of Instruction</FieldLabel>
                <Input value={medium} onChange={(e) => setMedium(e.target.value)} />
              </div>
              <div>
                <FieldLabel>Board Affiliation Number</FieldLabel>
                <Input value={affiliationNumber} onChange={(e) => setAffiliationNumber(e.target.value)} />
              </div>
              <div>
                <FieldLabel>UDISE+ School Code</FieldLabel>
                <Input value={udiseCode} onChange={(e) => setUdiseCode(e.target.value)} />
              </div>
              <div>
                <FieldLabel>Official Phone</FieldLabel>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <FieldLabel>Academic Sessions Enabled</FieldLabel>
                <Input value={school.academicSessions.join(', ')} disabled />
              </div>
            </div>

            <div className="pt-2">
              <FieldLabel>School Working Days</FieldLabel>
              <div className="flex flex-wrap gap-2 mt-1">
                {allDays.map((day) => {
                  const active = workingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleWorkingDay(day)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#4F46E5] border-[#4F46E5] text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button type="submit">Save Institutional Profile</Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#4F46E5]" />
                <span>Campus Branches</span>
              </h3>
              <span className="text-xs font-mono text-slate-500">{school.branches.length} total</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {school.branches.map((br) => (
                <div key={br.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{br.name}</p>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {br.studentCount} students
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {br.address} · {br.city}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
              <Calendar className="w-4 h-4 text-[#4F46E5]" />
              <span>Holiday Configuration</span>
            </h3>
            <div className="space-y-2 mb-4">
              {school.holidays.map((h, i) => (
                <div
                  key={`${h.date}-${i}`}
                  className="flex items-center justify-between text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{h.title}</p>
                    <p className="text-slate-500 dark:text-slate-400">{h.type} Holiday</p>
                  </div>
                  <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    {formatDate(h.date)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Input
                placeholder="Holiday title (e.g. Diwali Break)"
                value={holidayTitle}
                onChange={(e) => setHolidayTitle(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input type="date" value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} />
                <Select
                  value={holidayType}
                  onChange={(e) => setHolidayType(e.target.value as 'National' | 'State' | 'School')}
                >
                  <option value="National">National</option>
                  <option value="State">State</option>
                  <option value="School">School</option>
                </Select>
              </div>
              <Button variant="outline" size="sm" className="w-full" onClick={handleAddHoliday}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Holiday</span>
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title="Register Campus Branch"
        description="Add a new campus or academic wing under this school tenant"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Branch / Wing Name</FieldLabel>
            <Input
              placeholder="e.g. Dwarka Junior Wing"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel required>City</FieldLabel>
            <Input value={newBranchCity} onChange={(e) => setNewBranchCity(e.target.value)} />
          </div>
          <div>
            <FieldLabel required>Address</FieldLabel>
            <Textarea
              rows={2}
              placeholder="Full campus address"
              value={newBranchAddress}
              onChange={(e) => setNewBranchAddress(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setBranchModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddBranch}>Register Branch</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 2: ADMISSION MANAGEMENT
 * ========================================================================== */
function AdmissionsView() {
  const {
    user,
    admissions,
    activeSchoolId,
    activeBranchId,
    academicSession,
    addAdmission,
    updateAdmissionStatus,
    toggleAdmissionDoc,
  } = useErpShallow((s) => ({
    user: s.user,
    admissions: s.admissions,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addAdmission: s.addAdmission,
    updateAdmissionStatus: s.updateAdmissionStatus,
    toggleAdmissionDoc: s.toggleAdmissionDoc,
  }));

  const [statusFilter, setStatusFilter] = useState<'ALL' | AdmissionApplication['status']>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<AdmissionApplication | null>(null);
  const [rejectModalApp, setRejectModalApp] = useState<AdmissionApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const schoolApps = useMemo(
    () =>
      admissions.filter((a) =>
        matchesSchoolScope(a, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [admissions, activeSchoolId, activeBranchId, academicSession]
  );

  const filtered = useMemo(
    () => (statusFilter === 'ALL' ? schoolApps : schoolApps.filter((a) => a.status === statusFilter)),
    [schoolApps, statusFilter]
  );

  const form = useForm<AdmissionFormValues>({
    resolver: zodResolver(admissionSchema),
    defaultValues: {
      studentName: '',
      applyingClass: 'Class 6',
      stream: 'General',
      guardianName: '',
      guardianPhone: '',
      guardianEmail: '',
      previousSchool: '',
      source: 'Online Portal',
    },
  });

  const onSubmit = (values: AdmissionFormValues) => {
    addAdmission({
      schoolId: activeSchoolId,
      studentName: values.studentName,
      applyingClass: values.applyingClass,
      stream: values.stream,
      guardianName: values.guardianName,
      guardianPhone: values.guardianPhone,
      guardianEmail: values.guardianEmail,
      previousSchool: values.previousSchool,
      source: values.source,
      documents: {
        birthCertificate: true,
        transferCertificate: false,
        aadhaarCopy: true,
        previousMarksheet: false,
      },
      status: 'Submitted',
    });
    toast.success(`Application logged for ${values.studentName}`);
    form.reset();
    setModalOpen(false);
  };

  const columns: ColumnDef<AdmissionApplication, unknown>[] = [
    {
      accessorKey: 'applicationNo',
      header: 'Application No',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {row.original.applicationNo}
        </span>
      ),
    },
    {
      accessorKey: 'studentName',
      header: 'Applicant & Guardian',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.studentName}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {row.original.guardianName} · {row.original.guardianPhone}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'applyingClass',
      header: 'Class & Stream',
      cell: ({ row }) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {row.original.applyingClass} · {row.original.stream}
        </span>
      ),
    },
    {
      accessorKey: 'source',
      header: 'Source',
      cell: ({ row }) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">{row.original.source}</span>
      ),
    },
    {
      id: 'docs',
      header: 'Documents',
      cell: ({ row }) => {
        const vals = Object.values(row.original.documents);
        const done = vals.filter(Boolean).length;
        return (
          <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
            {done}/{vals.length} verified
          </span>
        );
      },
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
      cell: ({ row }) => {
        const app = row.original;
        return (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => setSelectedApp(app)}>
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Verify</span>
            </Button>
            {app.status !== 'Approved' && app.status !== 'Rejected' && (
              <Button
                variant="success"
                size="sm"
                onClick={() => {
                  updateAdmissionStatus(app.id, 'Approved');
                  toast.success(`${app.studentName} approved and auto-enrolled in Student Directory`);
                }}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Approve</span>
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const liveSelected = selectedApp ? admissions.find((a) => a.id === selectedApp.id) || null : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions & Enquiries"
        subtitle="Manage online applications, walk-in enquiries, document verification, and student enrollment"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv(
                  'admissions_report.csv',
                  ['App No', 'Student', 'Class', 'Stream', 'Guardian', 'Phone', 'Source', 'Status'],
                  filtered.map((a) => [
                    a.applicationNo,
                    a.studentName,
                    a.applyingClass,
                    a.stream,
                    a.guardianName,
                    a.guardianPhone,
                    a.source,
                    a.status,
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button onClick={() => setModalOpen(true)}>
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Application</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Applications" value={schoolApps.length} subtext="Current session" />
        <StatCard
          label="Enquiries & Submitted"
          value={schoolApps.filter((a) => a.status === 'Enquiry' || a.status === 'Submitted').length}
          subtext="Awaiting screening"
        />
        <StatCard
          label="Document Verification"
          value={schoolApps.filter((a) => a.status === 'Document Verification').length}
          subtext="Checklist pending"
        />
        <StatCard
          label="Approved & Enrolled"
          value={schoolApps.filter((a) => a.status === 'Approved').length}
          trend={{ text: 'Auto-synced to Students', positive: true }}
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search by application no, student, guardian, or class…"
        toolbarExtra={
          <SegmentedTabs
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { id: 'ALL', label: 'All', count: schoolApps.length },
              {
                id: 'Enquiry',
                label: 'Enquiry',
                count: schoolApps.filter((a) => a.status === 'Enquiry').length,
              },
              {
                id: 'Document Verification',
                label: 'Verification',
                count: schoolApps.filter((a) => a.status === 'Document Verification').length,
              },
              {
                id: 'Approved',
                label: 'Approved',
                count: schoolApps.filter((a) => a.status === 'Approved').length,
              },
            ]}
          />
        }
      />

      {/* New Admission Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Admission Application"
        description="Log an enquiry or online admission application form"
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Student Full Name</FieldLabel>
              <Input {...form.register('studentName')} placeholder="e.g. Aarohi Deshmukh" />
              <FieldError message={form.formState.errors.studentName?.message} />
            </div>
            <div>
              <FieldLabel required>Applying Class</FieldLabel>
              <Select {...form.register('applyingClass')}>
                {INDIAN_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Academic Stream</FieldLabel>
              <Select {...form.register('stream')}>
                {STREAMS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Application Source</FieldLabel>
              <Select {...form.register('source')}>
                <option value="Online Portal">Online Portal</option>
                <option value="Walk-In Enquiry">Walk-In Enquiry</option>
                <option value="Referral">Referral</option>
              </Select>
            </div>
            <div>
              <FieldLabel required>Parent / Guardian Name</FieldLabel>
              <Input {...form.register('guardianName')} placeholder="e.g. Rajesh Deshmukh" />
              <FieldError message={form.formState.errors.guardianName?.message} />
            </div>
            <div>
              <FieldLabel required>Guardian Phone</FieldLabel>
              <Input {...form.register('guardianPhone')} placeholder="+91 98110 22334" />
              <FieldError message={form.formState.errors.guardianPhone?.message} />
            </div>
            <div>
              <FieldLabel required>Guardian Email</FieldLabel>
              <Input {...form.register('guardianEmail')} type="email" placeholder="parent@example.in" />
              <FieldError message={form.formState.errors.guardianEmail?.message} />
            </div>
            <div>
              <FieldLabel required>Previous School</FieldLabel>
              <Input {...form.register('previousSchool')} placeholder="e.g. St. Xavier's Primary" />
              <FieldError message={form.formState.errors.previousSchool?.message} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Application</Button>
          </div>
        </form>
      </Modal>

      {/* Document Verification Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelectedApp(null)}
        title={liveSelected?.studentName || ''}
        subtitle={
          liveSelected
            ? `${liveSelected.applicationNo} · ${liveSelected.applyingClass} (${liveSelected.stream})`
            : undefined
        }
      >
        {liveSelected && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-500">Guardian</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                  {liveSelected.guardianName}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Contact</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                  {liveSelected.guardianPhone}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Previous School</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                  {liveSelected.previousSchool}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Current Stage</p>
                <div className="mt-0.5">
                  <StatusText status={liveSelected.status} />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider mb-3">
                Mandatory Document Verification Checklist
              </h4>
              <div className="space-y-2">
                {(
                  [
                    ['birthCertificate', 'Municipal Birth Certificate'],
                    ['transferCertificate', 'Transfer Certificate (TC) / School Leaving'],
                    ['aadhaarCopy', 'Student & Parent Aadhaar KYC Copy'],
                    ['previousMarksheet', 'Previous Academic Year Report Card'],
                  ] as const
                ).map(([key, label]) => {
                  const checked = liveSelected.documents[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleAdmissionDoc(liveSelected.id, key)}
                      className="w-full flex items-center justify-between p-3 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-[#16A34A]" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                        {label}
                      </span>
                      <StatusText status={checked ? 'Verified' : 'Pending'} />
                    </button>
                  );
                })}
              </div>
            </div>

            {liveSelected.rejectionReason && (
              <div className="p-3 rounded-md border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-xs text-[#DC2626] dark:text-red-300">
                <strong>Rejection Reason:</strong> {liveSelected.rejectionReason}
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              {liveSelected.status !== 'Document Verification' && liveSelected.status !== 'Approved' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    updateAdmissionStatus(liveSelected.id, 'Document Verification');
                    toast.info('Moved to Document Verification stage');
                  }}
                >
                  Mark In Verification
                </Button>
              )}
              <PermissionGuard user={user} permission="admissions.approve">
                {liveSelected.status !== 'Approved' && (
                  <Button
                    variant="success"
                    onClick={() => {
                      updateAdmissionStatus(liveSelected.id, 'Approved');
                      toast.success(`${liveSelected.studentName} enrolled into Student Directory`);
                    }}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Approve &amp; Enroll Student</span>
                  </Button>
                )}
                {liveSelected.status !== 'Rejected' && liveSelected.status !== 'Approved' && (
                  <Button
                    variant="danger"
                    onClick={() => {
                      setRejectModalApp(liveSelected);
                      setRejectionReason('');
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject with Reason</span>
                  </Button>
                )}
              </PermissionGuard>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(rejectModalApp)}
        onClose={() => setRejectModalApp(null)}
        title="Reject Admission Application"
        description={
          rejectModalApp
            ? `${rejectModalApp.studentName} (${rejectModalApp.applicationNo})`
            : undefined
        }
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Rejection Reason</FieldLabel>
            <Textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Seat capacity filled for Class 11 Science / Missing valid TC"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setRejectModalApp(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!rejectionReason.trim()) {
                  toast.error('Please enter a rejection reason');
                  return;
                }
                if (rejectModalApp) {
                  updateAdmissionStatus(rejectModalApp.id, 'Rejected', rejectionReason.trim());
                  toast.error(`Application ${rejectModalApp.applicationNo} rejected`);
                  setRejectModalApp(null);
                }
              }}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 3: STUDENT DIRECTORY, PROFILES, PROMOTION, TRANSFER, ALUMNI & ID CARD
 * ========================================================================== */
function StudentsDirectoryView({ isPrincipalView }: { isPrincipalView: boolean }) {
  const {
    user,
    students,
    schools,
    routes,
    attendance,
    results,
    transactions,
    auditLogs,
    activeSchoolId,
    activeBranchId,
    academicSession,
    addStudent,
    updateStudent,
    deleteStudent,
  } = useErpShallow((s) => ({
    user: s.user,
    students: s.students,
    schools: s.schools,
    routes: s.routes,
    attendance: s.attendance,
    results: s.results,
    transactions: s.transactions,
    auditLogs: s.auditLogs,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addStudent: s.addStudent,
    updateStudent: s.updateStudent,
    deleteStudent: s.deleteStudent,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const schoolRoutes = routes.filter((route) =>
    matchesSchoolScope(route, { schoolId: activeSchoolId, branchId: activeBranchId })
  );
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentRecord['status']>('ALL');
  const [drawerStudent, setDrawerStudent] = useState<StudentRecord | null>(null);
  const [profileTab, setProfileTab] = useState<
    | 'overview'
    | 'personal'
    | 'guardian'
    | 'academics'
    | 'attendance'
    | 'exams'
    | 'fees'
    | 'documents'
    | 'previous'
    | 'activity'
  >('overview');
  const [importOpen, setImportOpen] = useState(false);
  const [idCardStudent, setIdCardStudent] = useState<StudentRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);

  const schoolStudents = useMemo(
    () =>
      students.filter((s) =>
        matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [students, activeSchoolId, activeBranchId, academicSession]
  );

  const filtered = useMemo(
    () =>
      schoolStudents.filter((s) => {
        if (classFilter !== 'ALL' && s.className !== classFilter) return false;
        if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
        return true;
      }),
    [schoolStudents, classFilter, statusFilter]
  );

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: emptyStudentFormValues(school.city, school.state),
  });

  const openAddModal = () => {
    setEditingStudent(null);
    form.reset(emptyStudentFormValues(school.city, school.state, `R-${Math.floor(100 + Math.random() * 899)}`));
    setFormOpen(true);
  };

  const openEditModal = (st: StudentRecord) => {
    setEditingStudent(st);
    form.reset(studentToFormValues(st));
    setFormOpen(true);
  };

  const onSubmit = (values: StudentFormValues) => {
    const studentValues = {
      ...values,
      admissionDate: values.admissionDate || undefined,
      transportRouteId: values.transportRouteId || undefined,
      documentsVerified: Object.values(values.documents).every(Boolean),
    };
    if (editingStudent) {
      updateStudent(editingStudent.id, studentValues);
      toast.success(`Updated profile for ${values.fullName}`);
    } else {
      addStudent({
        schoolId: activeSchoolId,
        branchId: activeBranchId || school.branches[0]?.id || 'BR-001',
        academicSession,
        status: 'Active',
        attendancePercent: 100,
        overallPercent: 0,
        feeBalanceInr: 0,
        ...studentValues,
      });
      toast.success(`${values.fullName} enrolled in ${values.className}-${values.section}`);
    }
    setFormOpen(false);
  };

  const promoteStudent = (st: StudentRecord) => {
    const idx = INDIAN_CLASSES.indexOf(st.className);
    const academicHistory = [
      ...(st.academicHistory || []),
      {
        academicSession: st.academicSession,
        className: st.className,
        section: st.section,
        stream: st.stream,
        attendancePercent: st.attendancePercent,
        overallPercent: st.overallPercent,
        feeBalanceInr: st.feeBalanceInr,
      },
    ];

    if (idx >= INDIAN_CLASSES.length - 1) {
      updateStudent(st.id, { academicHistory, status: 'Alumni' });
      toast.success(`${st.fullName} graduated and moved to Alumni directory`);
    } else {
      const sessionParts = /^(\d{4})-(\d{2})$/.exec(st.academicSession);
      if (!sessionParts) {
        toast.error(`Cannot promote ${st.fullName}: academic session is invalid.`);
        return;
      }

      const nextStartYear = Number(sessionParts[1]) + 1;
      const nextEndYear = (Number(sessionParts[2]) + 1) % 100;
      const nextClass = INDIAN_CLASSES[idx + 1];
      updateStudent(st.id, {
        academicHistory,
        academicSession: `${nextStartYear}-${String(nextEndYear).padStart(2, '0')}`,
        className: nextClass,
        status: 'Promoted',
      });
      toast.success(`${st.fullName} promoted to ${nextClass}`);
    }
  };

  const liveDrawer = drawerStudent ? students.find((s) => s.id === drawerStudent.id) || null : null;

  const columns: ColumnDef<StudentRecord, unknown>[] = [
    {
      accessorKey: 'admissionNo',
      header: 'Admission No',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
          {row.original.admissionNo}
        </span>
      ),
    },
    {
      accessorKey: 'fullName',
      header: 'Student',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.fullName}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Roll {row.original.rollNo} · {row.original.guardianName}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'className',
      header: 'Class & Stream',
      cell: ({ row }) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {row.original.className}-{row.original.section} · {row.original.stream}
        </span>
      ),
    },
    {
      accessorKey: 'attendancePercent',
      header: 'Attendance',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
          {row.original.attendancePercent}%
        </span>
      ),
    },
    {
      accessorKey: 'overallPercent',
      header: 'Academic Avg',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
          {row.original.overallPercent > 0 ? `${row.original.overallPercent}%` : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'feeBalanceInr',
      header: 'Fee Due',
      cell: ({ row }) => (
        <span
          className={`font-mono text-xs tabular-nums ${
            row.original.feeBalanceInr > 0
              ? 'text-[#DC2626] dark:text-red-400 font-medium'
              : 'text-[#16A34A] dark:text-emerald-400'
          }`}
        >
          {row.original.feeBalanceInr > 0 ? formatINR(row.original.feeBalanceInr) : 'Cleared'}
        </span>
      ),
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
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setDrawerStudent(row.original)}>
            <Eye className="w-3.5 h-3.5" />
            <span>Profile</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIdCardStudent(row.original)}
            title="Preview ID Card"
          >
            <IdCard className="w-3.5 h-3.5" />
          </Button>
          {!isPrincipalView && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openEditModal(row.original)}
              title="Edit Student"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const avgAttendance = schoolStudents.length
    ? Math.round(schoolStudents.reduce((a, b) => a + b.attendancePercent, 0) / schoolStudents.length)
    : 0;
  const avgAcademic = schoolStudents.filter((s) => s.overallPercent > 0).length
    ? Math.round(
        schoolStudents
          .filter((s) => s.overallPercent > 0)
          .reduce((a, b) => a + b.overallPercent, 0) /
          schoolStudents.filter((s) => s.overallPercent > 0).length
      )
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isPrincipalView ? 'Student Progress & Academic Records' : 'Student Directory'}
        subtitle={
          isPrincipalView
            ? `Monitor attendance, academic averages, promotion readiness, and alumni across ${school.name}`
            : `Complete LKG–Class 12 directory across all Indian streams · ${school.name}`
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv(
                  'students_directory.csv',
                  [
                    'Admission No',
                    'Roll No',
                    'Name',
                    'Class',
                    'Section',
                    'Stream',
                    'Attendance %',
                    'Academic %',
                    'Fee Due (INR)',
                    'Guardian',
                    'Phone',
                    'Status',
                  ],
                  filtered.map((s) => [
                    s.admissionNo,
                    s.rollNo,
                    s.fullName,
                    s.className,
                    s.section,
                    s.stream,
                    s.attendancePercent,
                    s.overallPercent,
                    s.feeBalanceInr,
                    s.guardianName,
                    s.guardianPhone,
                    s.status,
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
            <PermissionGuard user={user} permission="students.create">
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="w-3.5 h-3.5" />
                <span>Import CSV</span>
              </Button>
              <Button onClick={openAddModal}>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Student</span>
              </Button>
            </PermissionGuard>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Students"
          value={schoolStudents.filter((s) => s.status === 'Active' || s.status === 'Promoted').length}
          subtext={`Across ${new Set(schoolStudents.map((s) => s.className)).size} grades`}
        />
        <StatCard label="Avg Attendance" value={`${avgAttendance}%`} trend={{ text: 'Above 75% norm', positive: true }} />
        <StatCard label="Academic Average" value={`${avgAcademic}%`} subtext="Evaluated cohorts" />
        <StatCard
          label="Alumni & Transfers"
          value={schoolStudents.filter((s) => s.status === 'Alumni' || s.status === 'Transferred').length}
          subtext="Archived records"
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search by name, admission no, roll no, or parent phone…"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-36 h-8 text-xs"
            >
              <option value="ALL">All Classes</option>
              {INDIAN_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <SegmentedTabs
              value={statusFilter}
              onChange={setStatusFilter}
              tabs={[
                { id: 'ALL', label: 'All' },
                { id: 'Active', label: 'Active' },
                { id: 'Promoted', label: 'Promoted' },
                { id: 'Alumni', label: 'Alumni' },
                { id: 'Transferred', label: 'Transferred' },
              ]}
            />
          </div>
        }
      />

      {/* 10-Tab Student Profile Drawer */}
      <Drawer
        open={Boolean(liveDrawer)}
        onClose={() => {
          setDrawerStudent(null);
          setProfileTab('overview');
        }}
        title={liveDrawer?.fullName || ''}
        subtitle={
          liveDrawer
            ? `${liveDrawer.admissionNo} · ${liveDrawer.className}-${liveDrawer.section} · ${liveDrawer.stream}`
            : undefined
        }
      >
        {liveDrawer && (() => {
          const stAttendance = attendance.filter((a) => a.studentId === liveDrawer.id);
          const stResults = results.filter((r) => r.studentId === liveDrawer.id);
          const stTxns = transactions.filter((t) => t.studentId === liveDrawer.id);
          const stLogs = auditLogs.filter(
            (l) =>
              l.details.toLowerCase().includes(liveDrawer.fullName.toLowerCase()) ||
              l.details.includes(liveDrawer.id)
          );
          const academicHistory = [...(liveDrawer.academicHistory || [])].sort((a, b) =>
            b.academicSession.localeCompare(a.academicSession)
          );
          const tabs = [
            { id: 'overview' as const, label: 'Overview' },
            { id: 'personal' as const, label: 'Personal' },
            { id: 'guardian' as const, label: 'Parent / Guardian' },
            { id: 'academics' as const, label: 'Academic' },
            { id: 'attendance' as const, label: 'Attendance' },
            { id: 'exams' as const, label: 'Exams' },
            { id: 'fees' as const, label: 'Fees' },
            { id: 'documents' as const, label: 'Documents' },
            { id: 'previous' as const, label: 'History' },
            { id: 'activity' as const, label: 'Activity' },
          ];

          return (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Session <span className="font-mono font-medium">{liveDrawer.academicSession}</span> · Roll{' '}
                  <span className="font-mono font-medium">{liveDrawer.rollNo}</span>
                </div>
                <StatusText status={liveDrawer.status} />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-profile-section"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Profile section
                </label>
                <Select
                  id="student-profile-section"
                  value={profileTab}
                  onChange={(event) => {
                    const selectedTab = tabs.find((tab) => tab.id === event.target.value);
                    if (selectedTab) setProfileTab(selectedTab.id);
                  }}
                  className="h-10"
                >
                  {tabs.map((tab) => (
                    <option key={tab.id} value={tab.id}>
                      {tab.label}
                    </option>
                  ))}
                </Select>
              </div>

              {profileTab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">Attendance</p>
                      <p className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {liveDrawer.attendancePercent}%
                      </p>
                    </div>
                    <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">Academic Avg</p>
                      <p className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {liveDrawer.overallPercent}%
                      </p>
                    </div>
                    <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">Fee Balance</p>
                      <p className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {formatINR(liveDrawer.feeBalanceInr)}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                    <p><strong>Class &amp; Stream:</strong> {liveDrawer.className}-{liveDrawer.section} ({liveDrawer.stream})</p>
                    <p><strong>Primary Guardian:</strong> {liveDrawer.guardianName} ({liveDrawer.guardianPhone})</p>
                    <p><strong>Documents Status:</strong> {liveDrawer.documentsVerified ? 'KYC & Certificates Verified' : 'Pending Verification'}</p>
                  </div>
                </div>
              )}

              {profileTab === 'personal' && (
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Date of Birth</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{formatDate(liveDrawer.dob)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Gender &amp; Blood Group</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.gender} · {liveDrawer.bloodGroup}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Nationality &amp; Mother Tongue</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">
                      {liveDrawer.nationality || '—'} · {liveDrawer.motherTongue || '—'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Residential Address</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">
                      {liveDrawer.address}, {liveDrawer.city}, {liveDrawer.state}
                      {liveDrawer.postalCode ? ` ${liveDrawer.postalCode}` : ''}
                    </dd>
                  </div>
                  {liveDrawer.permanentAddress && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Permanent Address</dt>
                      <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.permanentAddress}</dd>
                    </div>
                  )}
                  <div className="col-span-2">
                    <dt className="text-slate-500">Medical &amp; Emergency Notes</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.medicalInfo}</dd>
                  </div>
                  {(liveDrawer.doctorName || liveDrawer.doctorPhone) && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Doctor / Clinic</dt>
                      <dd className="font-medium text-slate-900 dark:text-white mt-0.5">
                        {[liveDrawer.doctorName, liveDrawer.doctorPhone].filter(Boolean).join(' · ')}
                      </dd>
                    </div>
                  )}
                </dl>
              )}

              {profileTab === 'guardian' && (
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Guardian Name</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.guardianName}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Relationship</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.guardianRelation}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Mobile Phone</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.guardianPhone}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Email</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5 truncate">{liveDrawer.guardianEmail}</dd>
                  </div>
                  {liveDrawer.fatherName && (
                    <div>
                      <dt className="text-slate-500">Father / Parent 1</dt>
                      <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.fatherName}</dd>
                    </div>
                  )}
                  {liveDrawer.motherName && (
                    <div>
                      <dt className="text-slate-500">Mother / Parent 2</dt>
                      <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.motherName}</dd>
                    </div>
                  )}
                  {(liveDrawer.emergencyContactName || liveDrawer.emergencyContactPhone) && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Emergency Contact</dt>
                      <dd className="font-medium text-slate-900 dark:text-white mt-0.5">
                        {[liveDrawer.emergencyContactName, liveDrawer.emergencyContactPhone].filter(Boolean).join(' · ')}
                      </dd>
                    </div>
                  )}
                </dl>
              )}

              {profileTab === 'academics' && (
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Current Session</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white mt-0.5">AY {liveDrawer.academicSession}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Admission Number</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.admissionNo}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Admission Date</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">
                      {liveDrawer.admissionDate ? formatDate(liveDrawer.admissionDate) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Previous School / Class</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">
                      {liveDrawer.previousSchool}{liveDrawer.previousClass ? ` · ${liveDrawer.previousClass}` : ''}
                    </dd>
                  </div>
                  {liveDrawer.transferCertificateNo && (
                    <div>
                      <dt className="text-slate-500">Transfer Certificate No.</dt>
                      <dd className="font-mono font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.transferCertificateNo}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500">Class / Section</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.className} — Section {liveDrawer.section}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Academic Stream</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{liveDrawer.stream}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Board Affiliation</dt>
                    <dd className="font-medium text-slate-900 dark:text-white mt-0.5">{school.boardName} ({school.name})</dd>
                  </div>
                </dl>
              )}

              {profileTab === 'attendance' && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-600 dark:text-slate-400">
                    Cumulative Session Attendance: <strong className="font-mono text-slate-900 dark:text-white">{liveDrawer.attendancePercent}%</strong>
                  </p>
                  {stAttendance.length === 0 ? (
                    <p className="text-slate-500">No individual daily exceptions logged for this student.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                      {stAttendance.map((a) => (
                        <div key={a.id} className="p-2.5 flex items-center justify-between">
                          <div>
                            <p className="font-mono text-slate-900 dark:text-white">{formatDate(a.date)}</p>
                            {a.remark && <p className="text-[11px] text-slate-500">{a.remark}</p>}
                          </div>
                          <StatusText status={a.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'exams' && (
                <div className="space-y-3 text-xs">
                  {stResults.length === 0 ? (
                    <p className="text-slate-500">No published examination results yet for this session.</p>
                  ) : (
                    stResults.map((r) => (
                      <div key={r.id} className="p-3 rounded-md border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-slate-900 dark:text-white">{r.examName}</p>
                          <StatusText status={r.approvalStatus} />
                        </div>
                        <p className="font-mono text-slate-700 dark:text-slate-300">
                          Score: {r.totalObtained}/{r.totalMax} · {r.percentage}% · Grade {r.grade}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {profileTab === 'fees' && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-600 dark:text-slate-400">
                    Outstanding Balance: <strong className="font-mono text-slate-900 dark:text-white">{formatINR(liveDrawer.feeBalanceInr)}</strong>
                  </p>
                  {stTxns.length === 0 ? (
                    <p className="text-slate-500">No fee receipts recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                      {stTxns.map((t) => (
                        <div key={t.id} className="p-2.5 flex items-center justify-between">
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">{t.feeHead}</p>
                            <p className="font-mono text-[11px] text-slate-500">{t.receiptNo} · {formatDate(t.date)}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-semibold text-slate-900 dark:text-white">{formatINR(t.netPaidInr || t.amountInr)}</p>
                            <StatusText status={t.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'documents' && (
                <div className="space-y-2 text-xs">
                  {STUDENT_DOCUMENTS.map((document) => {
                    const received = liveDrawer.documents?.[document.key] ?? liveDrawer.documentsVerified;
                    return (
                    <div key={document.key} className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-slate-800 dark:text-slate-200">{document.label}</span>
                      <StatusText status={received ? 'Verified' : 'Pending'} />
                    </div>
                    );
                  })}
                </div>
              )}

              {profileTab === 'previous' && (
                <div className="space-y-5 text-xs">
                  <section className="space-y-2">
                    <h3 className="font-semibold text-slate-900 dark:text-white">Previous Academic Years</h3>
                    {academicHistory.length === 0 ? (
                      <p className="text-slate-500">No previous academic-year records are available yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {academicHistory.map((record) => (
                          <div
                            key={record.academicSession}
                            className="p-3 rounded-md border border-slate-200 dark:border-slate-800"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                AY {record.academicSession}
                              </p>
                              <p className="text-slate-600 dark:text-slate-400">
                                {record.className}-{record.section} · {record.stream}
                              </p>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-2 text-slate-600 dark:text-slate-400">
                              <p>Attendance <span className="font-mono text-slate-900 dark:text-white">{record.attendancePercent}%</span></p>
                              <p>Average <span className="font-mono text-slate-900 dark:text-white">{record.overallPercent}%</span></p>
                              <p>Fee balance <span className="font-mono text-slate-900 dark:text-white">{formatINR(record.feeBalanceInr)}</span></p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                  <section className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                    <h3 className="font-semibold text-slate-900 dark:text-white">Previous Institution</h3>
                    <p className="text-slate-600 dark:text-slate-400">{liveDrawer.previousSchool}</p>
                    <p className="text-slate-500 pt-1">Transport Route Assigned</p>
                    <p className="font-mono text-slate-900 dark:text-white">
                      {liveDrawer.transportRouteId || 'Self / Parent Drop'}
                    </p>
                  </section>
                </div>
              )}

              {profileTab === 'activity' && (
                <div className="space-y-2 text-xs">
                  {stLogs.length === 0 ? (
                    <p className="text-slate-500">Profile created during AY {liveDrawer.academicSession} enrollment.</p>
                  ) : (
                    stLogs.map((log) => (
                      <div key={log.id} className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800">
                        <p className="font-medium text-slate-900 dark:text-white">{log.action}</p>
                        <p className="text-slate-600 dark:text-slate-400 mt-0.5">{log.details}</p>
                        <p className="font-mono text-[11px] text-slate-400 mt-1">{log.timestamp} · {log.actor}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              <PermissionGuard user={user} permission="students.update">
                {!isPrincipalView && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Student Lifecycle Actions
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => promoteStudent(liveDrawer)}>
                        <Award className="w-3.5 h-3.5" />
                        <span>Promote / Graduate</span>
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setIdCardStudent(liveDrawer)}>
                        <IdCard className="w-3.5 h-3.5" />
                        <span>Generate ID Card</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          updateStudent(liveDrawer.id, { status: 'Transferred' });
                          toast.info(`${liveDrawer.fullName} marked as Transferred (TC issued)`);
                        }}
                      >
                        Mark Transferred
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          updateStudent(liveDrawer.id, { status: 'Withdrawn' });
                          toast.info(`${liveDrawer.fullName} marked as Withdrawn`);
                        }}
                      >
                        Withdraw
                      </Button>
                      <PermissionGuard user={user} permission="students.delete">
                        <Button variant="danger" size="sm" onClick={() => setDeleteTarget(liveDrawer)}>
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </Button>
                      </PermissionGuard>
                    </div>
                  </div>
                )}
              </PermissionGuard>
            </div>
          );
        })()}
      </Drawer>

      {/* Bulk CSV / Excel Import UI Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Students (CSV / Excel)"
        description="Upload a formatted student roster CSV or test bulk ingestion with a sample Indian cohort"
        size="md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
            <p className="font-medium text-slate-900 dark:text-white">Upload Student CSV File</p>
            <p className="text-slate-500">
              Expected columns: Full Name, Class, Section, Stream, Guardian Name, Phone
            </p>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                toast.success(`Parsed "${file.name}" — ready for student batch import (Demo)`);
              }}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-white dark:file:bg-slate-900"
            />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                [
                  { fullName: 'Aadhya Rathore', className: 'Class 9', section: 'A', stream: 'General' as const, guardianName: 'Mahendra Rathore', guardianPhone: '+91 98290 44120' },
                  { fullName: 'Siddharth Joshi', className: 'Class 11', section: 'A', stream: 'Science (PCM)' as const, guardianName: 'Pankaj Joshi', guardianPhone: '+91 98291 55312' },
                  { fullName: 'Niharika Jain', className: 'Class 12', section: 'B', stream: 'Commerce' as const, guardianName: 'Sandeep Jain', guardianPhone: '+91 98292 66401' },
                ].forEach((row, i) => {
                  addStudent({
                    schoolId: activeSchoolId,
                    branchId: activeBranchId || school.branches[0]?.id || 'BR-001',
                    rollNo: `IMP-${i + 1}`,
                    fullName: row.fullName,
                    gender: i === 1 ? 'Male' : 'Female',
                    dob: '2010-07-12',
                    bloodGroup: 'O+',
                    className: row.className,
                    section: row.section,
                    stream: row.stream,
                    academicSession,
                    status: 'Active',
                    attendancePercent: 96,
                    overallPercent: 87,
                    feeBalanceInr: 0,
                    guardianName: row.guardianName,
                    guardianRelation: 'Father',
                    guardianPhone: row.guardianPhone,
                    guardianEmail: 'parent@school-import.in',
                    address: 'Imported via Bulk Roster CSV',
                    city: school.city,
                    state: school.state,
                    previousSchool: 'Transfer Admission',
                    medicalInfo: 'None',
                    documentsVerified: true,
                  });
                });
                toast.success('Imported 3 students from sample batch into Student Directory');
                setImportOpen(false);
              }}
            >
              Import Sample Indian Batch (3 Students)
            </Button>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingStudent ? `Edit Student — ${editingStudent.fullName}` : 'Enroll New Student'}
        description="Student profile, enrollment, family, health, transport and document checklist"
        size="xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Core Student & Primary Guardian Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel required>Full Name</FieldLabel>
              <Input {...form.register('fullName')} placeholder="e.g. Kabir Sharma" />
              <FieldError message={form.formState.errors.fullName?.message} />
            </div>
            <div>
              <FieldLabel required>Roll Number</FieldLabel>
              <Input {...form.register('rollNo')} placeholder="10A-14" />
              <FieldError message={form.formState.errors.rollNo?.message} />
            </div>
            <div>
              <FieldLabel required>Gender</FieldLabel>
              <Select {...form.register('gender')}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <FieldLabel required>Date of Birth</FieldLabel>
              <Input type="date" {...form.register('dob')} />
              <FieldError message={form.formState.errors.dob?.message} />
            </div>
            <div>
              <FieldLabel required>Blood Group</FieldLabel>
              <Select {...form.register('bloodGroup')}>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Class</FieldLabel>
              <Select {...form.register('className')}>
                {INDIAN_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Section</FieldLabel>
              <Select {...form.register('section')}>
                {['A', 'B', 'C', 'D'].map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Stream</FieldLabel>
              <Select {...form.register('stream')}>
                {STREAMS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Guardian Name</FieldLabel>
              <Input {...form.register('guardianName')} />
              <FieldError message={form.formState.errors.guardianName?.message} />
            </div>
            <div>
              <FieldLabel required>Relationship</FieldLabel>
              <Input {...form.register('guardianRelation')} placeholder="Father / Mother" />
              <FieldError message={form.formState.errors.guardianRelation?.message} />
            </div>
            <div>
              <FieldLabel required>Guardian Phone</FieldLabel>
              <Input {...form.register('guardianPhone')} placeholder="+91 98100 11223" />
              <FieldError message={form.formState.errors.guardianPhone?.message} />
            </div>
            <div>
              <FieldLabel required>Guardian Email</FieldLabel>
              <Input type="email" {...form.register('guardianEmail')} />
              <FieldError message={form.formState.errors.guardianEmail?.message} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Address</FieldLabel>
              <Textarea rows={2} {...form.register('address')} />
              <FieldError message={form.formState.errors.address?.message} />
            </div>
            <div>
              <FieldLabel required>City</FieldLabel>
              <Input {...form.register('city')} />
              <FieldError message={form.formState.errors.city?.message} />
            </div>
            <div>
              <FieldLabel required>State</FieldLabel>
              <Input {...form.register('state')} />
              <FieldError message={form.formState.errors.state?.message} />
            </div>
            <div>
              <FieldLabel required>Previous School</FieldLabel>
              <Input {...form.register('previousSchool')} />
              <FieldError message={form.formState.errors.previousSchool?.message} />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel required>Medical / Emergency Information</FieldLabel>
              <Textarea rows={2} {...form.register('medicalInfo')} />
              <FieldError message={form.formState.errors.medicalInfo?.message} />
            </div>
          </div>
          </section>

          <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Additional Student & Admission Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <FieldLabel>Admission Date</FieldLabel>
                <Input type="date" {...form.register('admissionDate')} />
              </div>
              <div>
                <FieldLabel>Nationality</FieldLabel>
                <Input {...form.register('nationality')} />
              </div>
              <div>
                <FieldLabel>Mother Tongue</FieldLabel>
                <Input {...form.register('motherTongue')} placeholder="e.g. Hindi" />
              </div>
              <div>
                <FieldLabel>Previous Class</FieldLabel>
                <Input {...form.register('previousClass')} placeholder="e.g. Class 5" />
              </div>
              <div>
                <FieldLabel>Transfer Certificate Number</FieldLabel>
                <Input {...form.register('transferCertificateNo')} />
              </div>
              <div>
                <FieldLabel>School Transport Route</FieldLabel>
                <Select {...form.register('transportRouteId')}>
                  <option value="">Self / Parent Drop</option>
                  {schoolRoutes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.routeCode} · {route.routeName}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Family & Emergency Contacts</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <FieldLabel>Father / Parent 1 Name</FieldLabel>
                <Input {...form.register('fatherName')} />
              </div>
              <div>
                <FieldLabel>Mother / Parent 2 Name</FieldLabel>
                <Input {...form.register('motherName')} />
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
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Address, Medical & Documents</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <FieldLabel>Permanent Address (if different)</FieldLabel>
                <Textarea rows={2} {...form.register('permanentAddress')} />
              </div>
              <div>
                <FieldLabel>Postal PIN Code</FieldLabel>
                <Input inputMode="numeric" maxLength={6} {...form.register('postalCode')} />
                <FieldError message={form.formState.errors.postalCode?.message} />
              </div>
              <div>
                <FieldLabel>Doctor / Clinic Name</FieldLabel>
                <Input {...form.register('doctorName')} />
              </div>
              <div>
                <FieldLabel>Doctor Contact Number</FieldLabel>
                <Input type="tel" {...form.register('doctorPhone')} />
                <FieldError message={form.formState.errors.doctorPhone?.message} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STUDENT_DOCUMENTS.map((document) => (
                <label key={document.key} className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300"
                    {...form.register(`documents.${document.key}`)}
                  />
                  <span>{document.label}</span>
                </label>
              ))}
            </div>
          </section>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingStudent ? 'Save Changes' : 'Enroll Student'}</Button>
          </div>
        </form>
      </Modal>

      {/* Student ID Card Preview Modal */}
      <Modal
        open={Boolean(idCardStudent)}
        onClose={() => setIdCardStudent(null)}
        title="Student Identity Card"
        description="Print-ready school ID card with emergency & board metadata"
        size="sm"
      >
        {idCardStudent && (
          <div className="space-y-4">
            <div className="border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-950">
              <div className="bg-[#4F46E5] text-white px-4 py-3 text-center">
                <p className="font-display text-sm font-semibold">{school.name}</p>
                <p className="text-[11px] opacity-90">
                  {school.boardName} Affiliated · {school.city}, {school.state}
                </p>
              </div>
              <div className="p-5 space-y-3 text-center">
                <div className="w-16 h-16 mx-auto rounded-full bg-indigo-100 dark:bg-indigo-950 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center font-display text-xl font-bold">
                  {idCardStudent.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div>
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {idCardStudent.fullName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {idCardStudent.className}-{idCardStudent.section} · {idCardStudent.stream}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-left text-xs pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <dt className="text-slate-500">Admission No</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white">
                      {idCardStudent.admissionNo}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Blood Group</dt>
                    <dd className="font-mono font-medium text-[#DC2626]">{idCardStudent.bloodGroup}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Guardian</dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {idCardStudent.guardianName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Emergency Tel</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white">
                      {idCardStudent.guardianPhone}
                    </dd>
                  </div>
                </dl>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Session {idCardStudent.academicSession}</span>
                  <span>Principal Signature</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIdCardStudent(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print ID Card</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteStudent(deleteTarget.id);
            setDrawerStudent(null);
            toast.success(`Removed ${deleteTarget.fullName} from directory`);
          }
        }}
        title="Remove Student Record"
        description={`Are you sure you want to permanently remove ${deleteTarget?.fullName} (${deleteTarget?.admissionNo})? This action is recorded in the audit log.`}
        confirmLabel="Remove Student"
      />
    </div>
  );
}

/* ============================================================================
 * CERTIFICATES GENERATOR (TC, BONAFIDE, CHARACTER, ID CARD)
 * ========================================================================== */
function CertificatesView() {
  const { students, schools, activeSchoolId, activeBranchId, academicSession } = useErpShallow((s) => ({
    students: s.students,
    schools: s.schools,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
  }));
  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const schoolStudents = students.filter((s) =>
    matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
  );

  const [certType, setCertType] = useState<'TC' | 'BONAFIDE' | 'CHARACTER'>('BONAFIDE');
  const [studentId, setStudentId] = useState(schoolStudents[0]?.id || '');
  const [reason, setReason] = useState('Passport / Scholarship / Higher Education Verification');
  const [conduct, setConduct] = useState('Exemplary & Good');

  const selected = schoolStudents.find((s) => s.id === studentId) || schoolStudents[0];
  const certNo = `CERT-${school.code}-${dayjs().format('YYMMDD')}-${selected?.rollNo || '01'}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificates & Official Documents"
        subtitle="Generate print-ready Transfer Certificates (TC), Bonafide Certificates, and Character Certificates"
        actions={
          <Button onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Certificate Configuration
          </h3>
          <div>
            <FieldLabel>Document Type</FieldLabel>
            <Select
              value={certType}
              onChange={(e) => setCertType(e.target.value as 'TC' | 'BONAFIDE' | 'CHARACTER')}
            >
              <option value="BONAFIDE">Bonafide Student Certificate</option>
              <option value="TC">Transfer Certificate (TC / SLC)</option>
              <option value="CHARACTER">Character & Conduct Certificate</option>
            </Select>
          </div>
          <div>
            <FieldLabel>Select Student</FieldLabel>
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {schoolStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.className}-{st.section} · {st.admissionNo})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Purpose / Leaving Reason</FieldLabel>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div>
            <FieldLabel>General Conduct</FieldLabel>
            <Input value={conduct} onChange={(e) => setConduct(e.target.value)} />
          </div>
          <Button
            className="w-full"
            onClick={() => {
              toast.success(`Certificate ${certNo} ready for printing`);
              window.print();
            }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Issue & Print Certificate</span>
          </Button>
        </Card>

        <Card className="lg:col-span-2 p-8 bg-white dark:bg-slate-900">
          {selected && (
            <div className="border-2 border-slate-300 dark:border-slate-700 rounded-md p-8 space-y-6">
              <div className="text-center border-b border-slate-200 dark:border-slate-800 pb-5">
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {school.name}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Affiliated to {school.boardName} (No. {school.affiliationNumber}) · UDISE+ {school.udiseCode}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {school.city}, {school.state} · {school.phone}
                </p>
                <div className="mt-4 inline-block border-b-2 border-[#4F46E5] pb-1">
                  <p className="font-display text-sm font-semibold uppercase tracking-widest text-[#4F46E5] dark:text-indigo-400">
                    {certType === 'TC'
                      ? 'Transfer Certificate (School Leaving)'
                      : certType === 'CHARACTER'
                        ? 'Character & Conduct Certificate'
                        : 'Bonafide Student Certificate'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-400">
                <span>Ref No: {certNo}</span>
                <span>Date: {dayjs().format('DD MMM YYYY')}</span>
              </div>

              <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-4">
                <p>
                  This is to certify that{' '}
                  <strong className="text-slate-900 dark:text-white">{selected.fullName}</strong>,
                  ward of{' '}
                  <strong className="text-slate-900 dark:text-white">{selected.guardianName}</strong>,
                  bearing Admission Number{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {selected.admissionNo}
                  </strong>
                  , is/was a bonafide student of this institution studying in{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {selected.className} (Section {selected.section}, {selected.stream})
                  </strong>{' '}
                  during the academic session <strong>{academicSession}</strong>.
                </p>
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-800/60 p-4 rounded-md">
                  <div>
                    <span className="text-slate-500">Date of Birth:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{formatDate(selected.dob)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Attendance Record:</span>{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {selected.attendancePercent}%
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">General Conduct:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{conduct}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Dues Clearance:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {selected.feeBalanceInr === 0 ? 'All Dues Cleared' : `Pending ${formatINR(selected.feeBalanceInr)}`}
                    </strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Purpose / Remarks:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{reason}</strong>
                  </div>
                </div>
              </div>

              <div className="pt-10 flex items-end justify-between text-xs text-slate-600 dark:text-slate-400">
                <div>
                  <p className="border-t border-slate-400 pt-1 w-40 text-center">Office Registrar</p>
                </div>
                <div>
                  <p className="border-t border-slate-400 pt-1 w-44 text-center font-medium text-slate-900 dark:text-white">
                    {school.principalName} (Principal)
                  </p>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
