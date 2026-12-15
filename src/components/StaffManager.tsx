import React, { useMemo, useState } from 'react';
import { Download, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Permission, Role, SchoolRecord, StaffSensitiveData, StaffView } from '../shared/types';
import { api, ApiError, exportRowsToCsv } from '../lib/api';

interface StaffManagerProps {
  token: string;
  role: Role;
  schools: SchoolRecord[];
  selectedSchoolId: string | null;
  staff: StaffView[];
  loading: boolean;
  permissions: Permission[];
  onRefresh: () => Promise<void>;
}

const DEPARTMENTS: StaffView['department'][] = [
  'STEM',
  'Humanities',
  'Arts',
  'Athletics',
  'Administration',
];
const EMPLOYMENT_TYPES: StaffView['employmentType'][] = ['Full-Time', 'Part-Time', 'Contract'];
const STAFF_STATUSES: StaffView['status'][] = ['Active', 'On Leave', 'Inactive'];
const CLEARANCE_LEVELS: StaffView['clearanceLevel'][] = ['Standard', 'Elevated', 'Executive'];

interface StaffFormState {
  schoolId: string;
  fullName: string;
  email: string;
  title: string;
  department: StaffView['department'];
  employmentType: StaffView['employmentType'];
  status: StaffView['status'];
  classesAssigned: string;
  clearanceLevel: StaffView['clearanceLevel'];
  sensitive: StaffSensitiveData;
}

const EMPTY_STAFF_FORM: StaffFormState = {
  schoolId: '',
  fullName: '',
  email: '',
  title: '',
  department: 'STEM',
  employmentType: 'Full-Time',
  status: 'Active',
  classesAssigned: '4',
  clearanceLevel: 'Standard',
  sensitive: {
    annualSalary: 78000,
    payrollId: '',
    personalPhone: '',
    emergencyContact: '',
    taxReference: '',
  },
};

export function StaffManager({
  token,
  role,
  schools,
  selectedSchoolId,
  staff,
  loading,
  permissions,
  onRefresh,
}: StaffManagerProps) {
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const showSchoolColumn = isSuperAdmin && !selectedSchoolId;

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<'ALL' | StaffView['department']>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StaffView['status']>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<StaffFormState>(EMPTY_STAFF_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<StaffView | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = isSuperAdmin || permissions.includes('manage_staff');
  const canViewComp = isSuperAdmin || permissions.includes('view_staff_compensation');
  const canExport = isSuperAdmin || permissions.includes('export_reports');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((member) => {
      if (deptFilter !== 'ALL' && member.department !== deptFilter) return false;
      if (statusFilter !== 'ALL' && member.status !== statusFilter) return false;
      if (!q) return true;
      return (
        member.fullName.toLowerCase().includes(q) ||
        member.employeeCode.toLowerCase().includes(q) ||
        member.schoolName.toLowerCase().includes(q) ||
        member.title.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q)
      );
    });
  }, [staff, search, deptFilter, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_STAFF_FORM,
      schoolId: selectedSchoolId || schools[0]?.id || '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (member: StaffView) => {
    setEditingId(member.id);
    setFormError(null);
    setForm({
      schoolId: member.schoolId,
      fullName: member.fullName,
      email: member.email,
      title: member.title,
      department: member.department,
      employmentType: member.employmentType,
      status: member.status,
      classesAssigned: String(member.classesAssigned),
      clearanceLevel: member.clearanceLevel,
      sensitive: member.sensitive || EMPTY_STAFF_FORM.sensitive,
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
        email: form.email,
        title: form.title,
        department: form.department,
        employmentType: form.employmentType,
        status: form.status,
        classesAssigned: Number(form.classesAssigned),
        clearanceLevel: form.clearanceLevel,
        sensitive: form.sensitive,
      };
      if (editingId) {
        await api.updateStaff(token, editingId, payload);
      } else {
        await api.createStaff(token, payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save staff member.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.deleteStaff(token, confirmDelete.id);
      setConfirmDelete(null);
      await onRefresh();
    } catch {
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      `scholavault-staff-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Employee ID',
        'School',
        'Full Name',
        'Email',
        'Title',
        'Department',
        'Type',
        'Status',
        'Classes Assigned',
        'Clearance',
        'Compensation',
      ],
      filtered.map((m) => [
        m.employeeCode,
        m.schoolName,
        m.fullName,
        m.email,
        m.title,
        m.department,
        m.employmentType,
        m.status,
        m.classesAssigned,
        m.clearanceLevel,
        m.sensitive ? `$${m.sensitive.annualSalary}` : 'Encrypted / Restricted',
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search staff name, title, ID, email…"
              aria-label="Search staff"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-slate-300 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(['ALL', ...DEPARTMENTS] as const).map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  deptFilter === dept
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dept === 'ALL' ? 'All Divisions' : dept}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StaffView['status'])}
            aria-label="Filter staff status"
            className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            {STAFF_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canExport && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Staff Member</span>
            </button>
          )}
        </div>
      </div>

      {/* Staff Roster Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700 tabular-nums">
            Showing {filtered.length} of {staff.length} staff members
          </span>
          <span>
            {canViewComp
              ? 'Compensation decrypted for your authorized role (AES-256-GCM)'
              : 'Compensation & payroll fields masked by RBAC policy'}
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">No staff members found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your filters or add a new faculty or administrative member.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">ID</th>
                  {showSchoolColumn && <th className="py-3 px-3">School</th>}
                  <th className="py-3 px-3">Faculty / Staff</th>
                  <th className="py-3 px-3">Division &amp; Type</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Classes</th>
                  <th className="py-3 px-3">Clearance</th>
                  <th className="py-3 px-3 text-right">Compensation</th>
                  {canManage && <th className="py-3 pl-3 pr-5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {member.employeeCode}
                    </td>
                    {showSchoolColumn && (
                      <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {member.schoolName}
                      </td>
                    )}
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-900">{member.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {member.title} · {member.email}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {member.department} · {member.employmentType}
                    </td>
                    <td
                      className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${
                        member.status === 'Active'
                          ? 'text-emerald-700'
                          : member.status === 'On Leave'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {member.status}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {member.classesAssigned}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {member.clearanceLevel}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {member.sensitive ? (
                        <div>
                          <p className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                            ${member.sensitive.annualSalary.toLocaleString()}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {member.sensitive.payrollId}
                          </p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                          <Lock className="w-3 h-3" />
                          <span>Restricted (v{member.keyVersion})</span>
                        </span>
                      )}
                    </td>
                    {canManage && (
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(member)}
                            title="Edit staff profile"
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(member)}
                            title="Remove staff member"
                            className="p-1.5 rounded text-slate-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit Staff Profile' : 'Add Faculty / Staff Member'}
              </h3>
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    School Email
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Academic Title / Position
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={form.department}
                    onChange={(e) =>
                      setForm({ ...form, department: e.target.value as StaffView['department'] })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Employment Type
                  </label>
                  <select
                    value={form.employmentType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        employmentType: e.target.value as StaffView['employmentType'],
                      })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {EMPLOYMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as StaffView['status'] })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {STAFF_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Classes Assigned
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="15"
                    required
                    value={form.classesAssigned}
                    onChange={(e) => setForm({ ...form, classesAssigned: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Data Clearance Level
                  </label>
                  <select
                    value={form.clearanceLevel}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        clearanceLevel: e.target.value as StaffView['clearanceLevel'],
                      })
                    }
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {CLEARANCE_LEVELS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(canViewComp || !editingId) && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-900">
                    Encrypted Payroll &amp; Emergency Records (AES-256-GCM)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        Annual Salary (USD)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={form.sensitive.annualSalary}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sensitive: {
                              ...form.sensitive,
                              annualSalary: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Payroll ID</label>
                      <input
                        type="text"
                        placeholder="PAY-2026-0001"
                        value={form.sensitive.payrollId}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sensitive: { ...form.sensitive, payrollId: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Personal Phone</label>
                      <input
                        type="text"
                        value={form.sensitive.personalPhone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sensitive: { ...form.sensitive, personalPhone: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Tax Reference</label>
                      <input
                        type="text"
                        value={form.sensitive.taxReference}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sensitive: { ...form.sensitive, taxReference: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">
                        Emergency Contact
                      </label>
                      <input
                        type="text"
                        value={form.sensitive.emergencyContact}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sensitive: { ...form.sensitive, emergencyContact: e.target.value },
                          })
                        }
                        className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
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
                  {saving ? 'Encrypting & Saving…' : editingId ? 'Save Changes' : 'Add Staff'}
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
              Remove staff member?
            </h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              Remove <span className="font-medium text-slate-900">{confirmDelete.fullName}</span>{' '}
              ({confirmDelete.employeeCode}) from the active staff roster? This action is recorded
              in the Security Audit Trail.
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
                {deleting ? 'Removing…' : 'Remove Staff'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
