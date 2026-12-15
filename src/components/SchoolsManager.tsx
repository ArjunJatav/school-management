import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Building2, Pencil, Plus, Search, ShieldCheck, X } from 'lucide-react';
import type { SchoolBoard, SchoolRecord } from '../shared/types';
import { api, ApiError } from '../lib/api';

interface SchoolsManagerProps {
  token: string;
  schools: SchoolRecord[];
  selectedSchoolId: string | null;
  loading: boolean;
  onSelectSchool: (schoolId: string | null) => void;
  onRefresh: () => Promise<void>;
}

const BOARDS: SchoolBoard[] = ['CBSE', 'ICSE', 'IB', 'State Board'];

interface SchoolFormState {
  name: string;
  board: SchoolBoard;
  city: string;
  principalName: string;
  contactEmail: string;
  createAdmin: boolean;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

const EMPTY_FORM: SchoolFormState = {
  name: '',
  board: 'CBSE',
  city: '',
  principalName: '',
  contactEmail: '',
  createAdmin: true,
  adminName: '',
  adminEmail: '',
  adminPassword: '',
};

export function SchoolsManager({
  token,
  schools,
  selectedSchoolId,
  loading,
  onSelectSchool,
  onRefresh,
}: SchoolsManagerProps) {
  const [search, setSearch] = useState('');
  const [boardFilter, setBoardFilter] = useState<'ALL' | SchoolBoard>('ALL');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<SchoolRecord | null>(null);
  const [form, setForm] = useState<SchoolFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const totals = useMemo(() => {
    const activeCount = schools.filter((s) => s.status === 'active').length;
    const totalStudents = schools.reduce((sum, s) => sum + (s.studentCount ?? 0), 0);
    const totalStaff = schools.reduce((sum, s) => sum + (s.staffCount ?? 0), 0);
    const totalAdmins = schools.reduce((sum, s) => sum + (s.adminCount ?? 0), 0);
    return { activeCount, totalStudents, totalStaff, totalAdmins };
  }, [schools]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (boardFilter !== 'ALL' && s.board !== boardFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.principalName.toLowerCase().includes(q) ||
        s.contactEmail.toLowerCase().includes(q)
      );
    });
  }, [schools, search, boardFilter]);

  const openCreateModal = () => {
    setEditingSchool(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (school: SchoolRecord) => {
    setEditingSchool(school);
    setForm({
      name: school.name,
      board: school.board,
      city: school.city,
      principalName: school.principalName,
      contactEmail: school.contactEmail,
      createAdmin: false,
      adminName: '',
      adminEmail: '',
      adminPassword: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setErrorMessage(null);
    setStatusMessage(null);

    if (!editingSchool && form.createAdmin && form.adminPassword.length < 8) {
      setFormError('School Admin password must be at least 8 characters long.');
      return;
    }

    setSaving(true);
    try {
      if (editingSchool) {
        await api.updateSchool(token, editingSchool.id, {
          name: form.name,
          board: form.board,
          city: form.city,
          principalName: form.principalName,
          contactEmail: form.contactEmail,
        });
        setStatusMessage(`Updated institutional profile for ${form.name}.`);
      } else {
        const res = await api.createSchool(token, {
          name: form.name,
          board: form.board,
          city: form.city,
          principalName: form.principalName,
          contactEmail: form.contactEmail,
          provisionAdmin: form.createAdmin
            ? {
                name: form.adminName,
                email: form.adminEmail,
                password: form.adminPassword,
              }
            : undefined,
        });
        setStatusMessage(
          res.adminUser
            ? `Onboarded ${res.school.name} and provisioned School Admin ${res.adminUser.email}.`
            : `Onboarded ${res.school.name} to the Super Admin panel.`
        );
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save school record.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (school: SchoolRecord) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setTogglingId(school.id);
    const nextStatus = school.status === 'active' ? 'suspended' : 'active';
    try {
      await api.updateSchool(token, school.id, { status: nextStatus });
      await onRefresh();
      setStatusMessage(
        nextStatus === 'suspended'
          ? `Suspended ${school.name} and revoked its active school admin sessions.`
          : `Reactivated ${school.name} on the platform.`
      );
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to update school status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Super Admin Controller Summary Strip */}
      <section aria-label="Platform multi-school summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Registered Schools</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {schools.length}
            </p>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              {totals.activeCount} active · {schools.length - totals.activeCount} suspended
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Total Enrolled Students</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {totals.totalStudents}
            </p>
            <p className="mt-2 text-xs text-slate-600">LKG to Class 12 across all schools</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Total Teachers &amp; Staff</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {totals.totalStaff}
            </p>
            <p className="mt-2 text-xs text-slate-600">Encrypted payroll &amp; HR profiles</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">School Admin Accounts</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {totals.totalAdmins}
            </p>
            <p className="mt-2 text-xs text-slate-600">Scoped strictly to assigned school</p>
          </div>
        </div>
      </section>

      {statusMessage && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-center justify-between">
          <span>{errorMessage}</span>
          <button type="button" onClick={() => setErrorMessage(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Onboarding Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search school name, code, city, principal…"
              aria-label="Search schools"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-slate-300 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(['ALL', ...BOARDS] as const).map((board) => (
              <button
                key={board}
                type="button"
                onClick={() => setBoardFilter(board)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  boardFilter === board
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {board === 'ALL' ? 'All Boards' : board}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedSchoolId && (
            <button
              type="button"
              onClick={() => onSelectSchool(null)}
              className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Reset Scope to All Schools
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Onboard New School</span>
          </button>
        </div>
      </div>

      {/* Schools Registry Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700 tabular-nums">
            Showing {filtered.length} of {schools.length} onboarded schools
          </span>
          <span>
            Super Admin controls all schools · School Admins are strictly isolated to their own
            school
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-12 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-900">No schools match filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your search or onboard a new school with its own dedicated School Admin.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Code</th>
                  <th className="py-3 px-3">School &amp; Principal</th>
                  <th className="py-3 px-3">Board &amp; City</th>
                  <th className="py-3 px-3 text-right">Students</th>
                  <th className="py-3 px-3 text-right">Teachers / Staff</th>
                  <th className="py-3 px-3 text-right">School Admins</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((school) => {
                  const isFocused = selectedSchoolId === school.id;
                  return (
                    <tr
                      key={school.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isFocused ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <td className="py-3.5 pl-5 pr-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {school.schoolCode}
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-medium text-slate-900">
                          {school.name}
                          {isFocused && (
                            <span className="ml-2 text-xs font-normal text-[#1D4ED8]">
                              · Active Scope
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          Principal: {school.principalName} · {school.contactEmail}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {school.board} · {school.city}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                        {school.studentCount ?? 0}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                        {school.staffCount ?? 0}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {school.adminCount ?? 0}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-xs font-medium whitespace-nowrap ${
                          school.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {school.status === 'active' ? 'Active' : 'Suspended'}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onSelectSchool(school.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
                          >
                            <span>Open School</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(school)}
                            title="Edit school details"
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === school.id}
                            onClick={() => handleToggleStatus(school)}
                            className={`text-xs font-medium disabled:opacity-50 ${
                              school.status === 'active'
                                ? 'text-red-700 hover:text-red-800'
                                : 'text-emerald-700 hover:text-emerald-800'
                            }`}
                          >
                            {school.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Onboard / Edit School Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {editingSchool ? 'Edit School Profile' : 'Onboard New School'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingSchool
                    ? 'Update school registration metadata and contact details'
                    : 'Register a new school tenant and optionally provision its dedicated School Admin'}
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

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {formError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    School Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Oakridge International Senior Secondary"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Education Board
                  </label>
                  <select
                    value={form.board}
                    onChange={(e) => setForm({ ...form, board: e.target.value as SchoolBoard })}
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {BOARDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bengaluru"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Principal Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Sunita Kulkarni"
                    value={form.principalName}
                    onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Official School Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="office@oakridge.edu"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              {!editingSchool && (
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.createAdmin}
                      onChange={(e) => setForm({ ...form, createAdmin: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span className="text-xs text-slate-700 leading-relaxed">
                      <span className="font-semibold text-slate-900">
                        Provision dedicated School Admin account immediately
                      </span>{' '}
                      — This admin will have full control over all students (LKG–12), teachers,
                      staff, and payroll inside this school only.
                    </span>
                  </label>

                  {form.createAdmin && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          School Admin Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Rajesh Verma"
                          value={form.adminName}
                          onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                          className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          School Admin Login Email
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="admin@oakridge.edu"
                          value={form.adminEmail}
                          onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                          className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-slate-600 mb-1">
                          Initial Password (min. 8 characters)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          placeholder="Strong password for the School Admin"
                          value={form.adminPassword}
                          onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                          className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Tenant data isolation enforced server-side
                </span>
                <div className="flex items-center gap-2">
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
                    {saving
                      ? 'Saving…'
                      : editingSchool
                      ? 'Save School Changes'
                      : 'Onboard School'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
