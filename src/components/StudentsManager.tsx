import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACADEMIC_STREAMS,
  CLASS_LEVELS,
  SCHOOL_WINGS,
  type AcademicStream,
  type ClassLevel,
  type Permission,
  type Role,
  type SchoolRecord,
  type SchoolWing,
  type StudentSensitivePii,
  type StudentView,
} from '../shared/types';
import { api, ApiError, exportRowsToCsv } from '../lib/api';

interface StudentsManagerProps {
  token: string;
  role: Role;
  schools: SchoolRecord[];
  selectedSchoolId: string | null;
  students: StudentView[];
  loading: boolean;
  permissions: Permission[];
  onRefresh: () => Promise<void>;
}

const ENROLLMENT_STATUSES: StudentView['enrollmentStatus'][] = [
  'Active',
  'Probation',
  'On Leave',
  'Graduated',
];
const TUITION_STATUSES: StudentView['tuitionStatus'][] = ['Paid', 'Pending', 'Scholarship'];

interface StudentFormState {
  schoolId: string;
  fullName: string;
  gradeLevel: ClassLevel;
  stream: AcademicStream;
  section: string;
  enrollmentStatus: StudentView['enrollmentStatus'];
  attendanceRate: string;
  gpa: string;
  tuitionStatus: StudentView['tuitionStatus'];
  advisorName: string;
  pii: StudentSensitivePii;
}

const EMPTY_FORM: StudentFormState = {
  schoolId: '',
  fullName: '',
  gradeLevel: 'Class 11',
  stream: 'Science (PCM)',
  section: '11-A',
  enrollmentStatus: 'Active',
  attendanceRate: '96.5',
  gpa: '3.60',
  tuitionStatus: 'Paid',
  advisorName: 'Dr. Kavita Subramanian',
  pii: {
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
    homeAddress: '',
    medicalNotes: 'None reported.',
  },
};

function defaultSectionForClass(level: ClassLevel): string {
  if (level === 'LKG' || level === 'UKG') return `${level}-A`;
  return `${level.replace('Class ', '')}-A`;
}

export function StudentsManager({
  token,
  role,
  schools,
  selectedSchoolId,
  students,
  loading,
  permissions,
  onRefresh,
}: StudentsManagerProps) {
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const showSchoolColumn = isSuperAdmin && !selectedSchoolId;
  const canManage = isSuperAdmin || permissions.includes('manage_students');
  const canDecryptPii = isSuperAdmin || permissions.includes('view_student_pii');
  const canExport = isSuperAdmin || permissions.includes('export_reports');

  const [search, setSearch] = useState('');
  const [wingFilter, setWingFilter] = useState<SchoolWing>('ALL');
  const [classFilter, setClassFilter] = useState<'ALL' | ClassLevel>('ALL');
  const [streamFilter, setStreamFilter] = useState<'ALL' | AcademicStream>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentView['enrollmentStatus']>('ALL');

  // Both Super Admin (all schools) and School Admin (own school) can view decrypted PII inline
  const [showFullPiiColumns, setShowFullPiiColumns] = useState<boolean>(canDecryptPii);

  const [selectedStudent, setSelectedStudent] = useState<StudentView | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<StudentView | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeWing = SCHOOL_WINGS.find((w) => w.id === wingFilter);
    return students.filter((s) => {
      if (wingFilter !== 'ALL' && activeWing && !activeWing.classes.includes(s.gradeLevel)) {
        return false;
      }
      if (classFilter !== 'ALL' && s.gradeLevel !== classFilter) return false;
      if (streamFilter !== 'ALL' && s.stream !== streamFilter) return false;
      if (statusFilter !== 'ALL' && s.enrollmentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.schoolName.toLowerCase().includes(q) ||
        s.gradeLevel.toLowerCase().includes(q) ||
        s.stream.toLowerCase().includes(q) ||
        s.section.toLowerCase().includes(q) ||
        s.advisorName.toLowerCase().includes(q) ||
        (s.pii?.guardianName?.toLowerCase().includes(q) ?? false) ||
        (s.pii?.guardianPhone?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [students, search, wingFilter, classFilter, streamFilter, statusFilter]);

  const handleClassChangeInForm = (nextClass: ClassLevel) => {
    const isSenior = nextClass === 'Class 11' || nextClass === 'Class 12';
    setForm((prev) => ({
      ...prev,
      gradeLevel: nextClass,
      stream: isSenior
        ? prev.stream === 'General'
          ? 'Science (PCM)'
          : prev.stream
        : 'General',
      section: editingId ? prev.section : defaultSectionForClass(nextClass),
    }));
  };

  const openCreateModal = () => {
    setEditingId(null);
    const initialClass: ClassLevel = classFilter !== 'ALL' ? classFilter : 'Class 11';
    const isSenior = initialClass === 'Class 11' || initialClass === 'Class 12';
    const initialStream: AcademicStream =
      streamFilter !== 'ALL' ? streamFilter : isSenior ? 'Science (PCM)' : 'General';
    const defaultSchoolId = selectedSchoolId || schools[0]?.id || '';
    setForm({
      ...EMPTY_FORM,
      schoolId: defaultSchoolId,
      gradeLevel: initialClass,
      stream: initialStream,
      section: defaultSectionForClass(initialClass),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = async (student: StudentView) => {
    setFormError(null);
    let detailed = student;
    if (canDecryptPii && !student.pii) {
      try {
        const res = await api.decryptStudentPii(token, student.id);
        detailed = res.student;
      } catch {
        // Proceed with non-PII fields if decryption fails
      }
    }
    setEditingId(detailed.id);
    setForm({
      schoolId: detailed.schoolId,
      fullName: detailed.fullName,
      gradeLevel: detailed.gradeLevel,
      stream: detailed.stream || 'General',
      section: detailed.section,
      enrollmentStatus: detailed.enrollmentStatus,
      attendanceRate: String(detailed.attendanceRate),
      gpa: String(detailed.gpa),
      tuitionStatus: detailed.tuitionStatus,
      advisorName: detailed.advisorName,
      pii: detailed.pii || EMPTY_FORM.pii,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        ...(isSuperAdmin && form.schoolId ? { schoolId: form.schoolId } : {}),
        fullName: form.fullName,
        gradeLevel: form.gradeLevel,
        stream: form.stream,
        section: form.section,
        enrollmentStatus: form.enrollmentStatus,
        attendanceRate: Number(form.attendanceRate),
        gpa: Number(form.gpa),
        tuitionStatus: form.tuitionStatus,
        advisorName: form.advisorName,
        pii: form.pii,
      };
      if (editingId) {
        await api.updateStudent(token, editingId, payload);
      } else {
        await api.createStudent(token, payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save student record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.deleteStudent(token, confirmDelete.id);
      if (selectedStudent?.id === confirmDelete.id) setSelectedStudent(null);
      setConfirmDelete(null);
      await onRefresh();
    } catch {
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleDecryptSelected = async (student: StudentView) => {
    setDecryptError(null);
    setDecrypting(true);
    try {
      const res = await api.decryptStudentPii(token, student.id);
      setSelectedStudent(res.student);
    } catch (err) {
      setDecryptError(
        err instanceof ApiError ? err.message : 'Decryption denied by server RBAC policy.'
      );
    } finally {
      setDecrypting(false);
    }
  };

  const handleExportCsv = () => {
    const includeFullPii = canDecryptPii && filtered.some((s) => Boolean(s.pii));
    const headers = includeFullPii
      ? [
          'Student ID',
          'School',
          'Full Name',
          'Class',
          'Stream',
          'Section',
          'Status',
          'Attendance %',
          'GPA',
          'Tuition',
          'Advisor',
          'Guardian Name',
          'Guardian Phone',
          'Guardian Email',
          'Home Address',
          'Medical Notes',
          'Encryption Key',
        ]
      : [
          'Student ID',
          'School',
          'Full Name',
          'Class',
          'Stream',
          'Section',
          'Status',
          'Attendance %',
          'GPA',
          'Tuition',
          'Advisor',
          'Encryption Key',
        ];

    const rows = filtered.map((s) =>
      includeFullPii
        ? [
            s.studentCode,
            s.schoolName,
            s.fullName,
            s.gradeLevel,
            s.stream,
            s.section,
            s.enrollmentStatus,
            s.attendanceRate,
            s.gpa,
            s.tuitionStatus,
            s.advisorName,
            s.pii?.guardianName || '',
            s.pii?.guardianPhone || '',
            s.pii?.guardianEmail || '',
            s.pii?.homeAddress || '',
            s.pii?.medicalNotes || '',
            `AES-256-GCM v${s.keyVersion}`,
          ]
        : [
            s.studentCode,
            s.schoolName,
            s.fullName,
            s.gradeLevel,
            s.stream,
            s.section,
            s.enrollmentStatus,
            s.attendanceRate,
            s.gpa,
            s.tuitionStatus,
            s.advisorName,
            `AES-256-GCM v${s.keyVersion}`,
          ]
    );

    exportRowsToCsv(
      `scholavault-students-${includeFullPii ? 'full-' : ''}${new Date()
        .toISOString()
        .slice(0, 10)}.csv`,
      headers,
      rows
    );
  };

  const statusTextColor = (status: StudentView['enrollmentStatus']) => {
    if (status === 'Active') return 'text-emerald-700';
    if (status === 'Probation') return 'text-red-700';
    if (status === 'On Leave') return 'text-amber-700';
    return 'text-slate-500';
  };

  return (
    <div className="space-y-5">
      {/* Full Student Access Banner (Super Admin across All Schools, School Admin across Own School) */}
      {canDecryptPii && (
        <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-xs text-slate-700">
              <span className="font-semibold text-slate-900">
                {isSuperAdmin
                  ? 'Super Admin All-School Student Access'
                  : 'School Admin Full Student Control'}
              </span>{' '}
              ·{' '}
              {isSuperAdmin
                ? 'Unrestricted visibility across all schools, all classes (LKG to Class 12), all streams, and decrypted guardian/medical records.'
                : 'Complete access to all students (LKG to Class 12), all streams, and decrypted guardian/medical records inside your assigned school.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFullPiiColumns((v) => !v)}
            className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            {showFullPiiColumns ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>Compact View</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>Show Guardian &amp; PII Columns</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                canDecryptPii
                  ? 'Search name, school, ID, class, stream, guardian or phone…'
                  : 'Search student name, ID, class, stream, section, advisor…'
              }
              aria-label="Search students"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-slate-300 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={classFilter}
              onChange={(e) => {
                const next = e.target.value as 'ALL' | ClassLevel;
                setClassFilter(next);
                if (next !== 'ALL') setWingFilter('ALL');
              }}
              aria-label="Filter by exact class"
              className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="ALL">All Classes (LKG–12)</option>
              {CLASS_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>

            <select
              value={streamFilter}
              onChange={(e) => setStreamFilter(e.target.value as 'ALL' | AcademicStream)}
              aria-label="Filter by stream"
              className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="ALL">All Streams</option>
              {ACADEMIC_STREAMS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | StudentView['enrollmentStatus'])
              }
              aria-label="Filter enrollment status"
              className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              {ENROLLMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {canExport && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="h-9 px-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{canDecryptPii ? 'Export Full CSV' : 'Export CSV'}</span>
              </button>
            )}

            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enroll Student</span>
              </button>
            )}
          </div>
        </div>

        {/* School Wing Quick Filter Bar */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 overflow-x-auto">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
            {SCHOOL_WINGS.map((wing) => (
              <button
                key={wing.id}
                type="button"
                onClick={() => {
                  setWingFilter(wing.id);
                  setClassFilter('ALL');
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  wingFilter === wing.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {wing.label}
              </button>
            ))}
          </div>
          {(wingFilter !== 'ALL' ||
            classFilter !== 'ALL' ||
            streamFilter !== 'ALL' ||
            statusFilter !== 'ALL' ||
            search) && (
            <button
              type="button"
              onClick={() => {
                setWingFilter('ALL');
                setClassFilter('ALL');
                setStreamFilter('ALL');
                setStatusFilter('ALL');
                setSearch('');
              }}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700 tabular-nums">
            Showing {filtered.length} of {students.length} students (LKG – Class 12)
          </span>
          <span>
            {canDecryptPii
              ? 'Full student dataset decrypted via AES-256-GCM for your authorized scope'
              : 'Guardian & medical PII encrypted at rest (AES-256-GCM)'}
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">No student records match filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your class, stream, or search filters, or enroll a new student from LKG to
              Class 12.
            </p>
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 h-9 px-4 inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enroll Student</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">ID</th>
                  {showSchoolColumn && <th className="py-3 px-3">School</th>}
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Class &amp; Section</th>
                  <th className="py-3 px-3">Stream</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Attendance</th>
                  <th className="py-3 px-3 text-right">GPA</th>
                  <th className="py-3 px-3">Tuition</th>
                  {canDecryptPii && showFullPiiColumns ? (
                    <>
                      <th className="py-3 px-3">Guardian Contact</th>
                      <th className="py-3 px-3">Address &amp; Medical</th>
                    </>
                  ) : (
                    <th className="py-3 px-3">PII Vault</th>
                  )}
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {student.studentCode}
                    </td>
                    {showSchoolColumn && (
                      <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {student.schoolName}
                      </td>
                    )}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{student.fullName}</p>
                      <p className="text-xs text-slate-500">Advisor: {student.advisorName}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-800 font-medium whitespace-nowrap">
                      {student.gradeLevel} · {student.section}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {student.stream}
                    </td>
                    <td
                      className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${statusTextColor(
                        student.enrollmentStatus
                      )}`}
                    >
                      {student.enrollmentStatus}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {student.attendanceRate.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                      {student.gpa.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {student.tuitionStatus}
                    </td>
                    {canDecryptPii && showFullPiiColumns ? (
                      <>
                        <td className="py-3 px-3 text-xs whitespace-nowrap">
                          <p className="font-medium text-slate-800">
                            {student.pii?.guardianName || '—'}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {student.pii?.guardianPhone || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs max-w-[220px]">
                          <p className="text-slate-700 truncate" title={student.pii?.homeAddress}>
                            {student.pii?.homeAddress || '—'}
                          </p>
                          <p
                            className="text-[11px] text-slate-500 truncate"
                            title={student.pii?.medicalNotes}
                          >
                            {student.pii?.medicalNotes || '—'}
                          </p>
                        </td>
                      </>
                    ) : (
                      <td className="py-3 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                        AES-256 v{student.keyVersion}
                      </td>
                    )}
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setDecryptError(null);
                            setSelectedStudent(student);
                          }}
                          title="Inspect profile & encrypted PII"
                          className="p-1.5 rounded text-slate-500 hover:text-[#1D4ED8] hover:bg-slate-100 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(student)}
                              title="Edit student"
                              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(student)}
                              title="Archive student"
                              className="p-1.5 rounded text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Encrypted PII Inspector Drawer */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35">
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-slate-500">
                    {selectedStudent.studentCode} · {selectedStudent.schoolName}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                    {selectedStudent.fullName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {selectedStudent.gradeLevel} · {selectedStudent.stream} ·{' '}
                    {selectedStudent.section} · {selectedStudent.enrollmentStatus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  aria-label="Close drawer"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-3 gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500">Attendance</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {selectedStudent.attendanceRate.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">GPA</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {selectedStudent.gpa.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Tuition</p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {selectedStudent.tuitionStatus}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-semibold text-slate-900">
                      Encrypted Guardian &amp; Medical PII
                    </h4>
                    <span className="font-mono text-xs text-slate-500">
                      Key v{selectedStudent.keyVersion}
                    </span>
                  </div>

                  <p className="mt-2 font-mono text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded px-3 py-2 break-all">
                    {selectedStudent.cipherPreview}
                  </p>

                  {decryptError && (
                    <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                      {decryptError}
                    </p>
                  )}

                  {selectedStudent.pii ? (
                    <dl className="mt-4 space-y-3 text-sm border-t border-slate-200 pt-4">
                      <div>
                        <dt className="text-xs text-slate-500">Primary Guardian</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {selectedStudent.pii.guardianName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Guardian Phone</dt>
                        <dd className="mt-0.5 font-mono text-xs text-slate-800">
                          {selectedStudent.pii.guardianPhone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Guardian Email</dt>
                        <dd className="mt-0.5 text-slate-800">
                          {selectedStudent.pii.guardianEmail}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Home Address</dt>
                        <dd className="mt-0.5 text-slate-800">
                          {selectedStudent.pii.homeAddress}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Medical &amp; Safeguarding Notes</dt>
                        <dd className="mt-0.5 text-slate-800 leading-relaxed">
                          {selectedStudent.pii.medicalNotes}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <div className="mt-4 pt-4 border-t border-slate-200">
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Sensitive guardian contact and medical notes remain encrypted in memory
                        until explicitly decrypted. Every decryption is recorded in the Security
                        Audit Trail.
                      </p>
                      {canDecryptPii ? (
                        <button
                          type="button"
                          disabled={decrypting}
                          onClick={() => handleDecryptSelected(selectedStudent)}
                          className="mt-3 w-full h-9 inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {decrypting
                              ? 'Decrypting Envelope…'
                              : 'Decrypt Guardian & Medical PII'}
                          </span>
                        </button>
                      ) : (
                        <p className="mt-3 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                          Restricted by RBAC: Your role does not include the &ldquo;Decrypt
                          Student PII&rdquo; permission.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal (LKG through Class 12 & All Streams) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {editingId ? 'Edit Student Profile' : 'Enroll New Student (LKG – Class 12)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any class from LKG to Class 12 and assign the applicable academic stream
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              {formError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {isSuperAdmin && schools.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Assigned School
                    </label>
                    <select
                      required
                      value={form.schoolId}
                      onChange={(e) => setForm({ ...form, schoolId: e.target.value })}
                      className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                    >
                      {schools.map((sch) => (
                        <option key={sch.id} value={sch.id}>
                          {sch.name} ({sch.schoolCode})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Class (LKG – Class 12)
                  </label>
                  <select
                    value={form.gradeLevel}
                    onChange={(e) => handleClassChangeInForm(e.target.value as ClassLevel)}
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Academic Stream
                  </label>
                  <select
                    value={form.stream}
                    onChange={(e) =>
                      setForm({ ...form, stream: e.target.value as AcademicStream })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {ACADEMIC_STREAMS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LKG-A, 5-B, 12-A"
                    value={form.section}
                    onChange={(e) => setForm({ ...form, section: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Enrollment Status
                  </label>
                  <select
                    value={form.enrollmentStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        enrollmentStatus: e.target.value as StudentView['enrollmentStatus'],
                      })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {ENROLLMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tuition Standing
                  </label>
                  <select
                    value={form.tuitionStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tuitionStatus: e.target.value as StudentView['tuitionStatus'],
                      })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {TUITION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Attendance Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    required
                    value={form.attendanceRate}
                    onChange={(e) => setForm({ ...form, attendanceRate: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    GPA / Performance (0.00 – 4.00)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    required
                    value={form.gpa}
                    onChange={(e) => setForm({ ...form, gpa: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Class Teacher / Advisor
                  </label>
                  <input
                    type="text"
                    required
                    value={form.advisorName}
                    onChange={(e) => setForm({ ...form, advisorName: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              {(canDecryptPii || !editingId) && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-900">
                    Protected Guardian &amp; Medical PII (Encrypted with AES-256-GCM)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Guardian Name</label>
                      <input
                        type="text"
                        required={!editingId}
                        value={form.pii.guardianName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            pii: { ...form.pii, guardianName: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Guardian Phone</label>
                      <input
                        type="text"
                        required={!editingId}
                        value={form.pii.guardianPhone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            pii: { ...form.pii, guardianPhone: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">Guardian Email</label>
                      <input
                        type="email"
                        value={form.pii.guardianEmail}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            pii: { ...form.pii, guardianEmail: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">Home Address</label>
                      <input
                        type="text"
                        value={form.pii.homeAddress}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            pii: { ...form.pii, homeAddress: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">Medical Notes</label>
                      <textarea
                        rows={2}
                        value={form.pii.medicalNotes}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            pii: { ...form.pii, medicalNotes: e.target.value },
                          })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {saving ? 'Encrypting & Saving…' : editingId ? 'Save Changes' : 'Enroll Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Archive student record?
            </h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              This will remove{' '}
              <span className="font-medium text-slate-900">{confirmDelete.fullName}</span> (
              {confirmDelete.studentCode}) from the active student directory. Previous daily
              encrypted backups will retain historical snapshots.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="h-9 px-3.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="h-9 px-3.5 rounded-md bg-red-600 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Removing…' : 'Archive Student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
