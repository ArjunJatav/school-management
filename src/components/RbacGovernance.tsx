import React, { useState } from 'react';
import { Check, Plus, ShieldAlert, UserCheck, UserX, X } from 'lucide-react';
import {
  ALL_PERMISSIONS,
  ROLE_METADATA,
  type Permission,
  type PortalUser,
  type Role,
  type RolePolicyMatrix,
  type SchoolRecord,
} from '../shared/types';
import { api, ApiError } from '../lib/api';

interface RbacGovernanceProps {
  token: string;
  currentUserId: string;
  schools: SchoolRecord[];
  users: PortalUser[];
  policy: RolePolicyMatrix | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const ROLES_ORDER: Role[] = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'DEPARTMENT_HEAD', 'AUDITOR'];

export function RbacGovernance({
  token,
  currentUserId,
  schools,
  users,
  policy,
  loading,
  onRefresh,
}: RbacGovernanceProps) {
  const [savingRole, setSavingRole] = useState<Role | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<Role>('SCHOOL_ADMIN');
  const [newSchoolId, setNewSchoolId] = useState<string>(schools[0]?.id || '');
  const [newDepartment, setNewDepartment] = useState('Administration');
  const [creating, setCreating] = useState(false);

  const handleTogglePermission = async (role: Role, permission: Permission) => {
    if (!policy || role === 'SUPER_ADMIN') return;
    setErrorMessage(null);
    setStatusMessage(null);

    const current = policy[role] || [];
    const next = current.includes(permission)
      ? current.filter((p) => p !== permission)
      : [...current, permission];

    setSavingRole(role);
    try {
      await api.updateRbacPolicy(token, role, next);
      await onRefresh();
      setStatusMessage(`Updated ${ROLE_METADATA[role].label} permission policy live.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to update RBAC policy.');
    } finally {
      setSavingRole(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const resolvedSchoolId =
      newRole === 'SUPER_ADMIN' ? null : newSchoolId || schools[0]?.id || null;
    if (newRole !== 'SUPER_ADMIN' && !resolvedSchoolId) {
      setErrorMessage('Please select a school to assign this account to.');
      return;
    }
    setCreating(true);
    try {
      await api.createUser(token, {
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        schoolId: resolvedSchoolId,
        department: newDepartment,
      });
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await onRefresh();
      setStatusMessage('Provisioned new institutional portal account.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateUser = async (
    user: PortalUser,
    updates: { role?: Role; schoolId?: string | null; status?: 'active' | 'suspended' }
  ) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const payload = { ...updates };
      if (payload.role && payload.role !== 'SUPER_ADMIN' && !user.schoolId && !payload.schoolId) {
        payload.schoolId = schools[0]?.id || null;
      }
      if (payload.role === 'SUPER_ADMIN') {
        payload.schoolId = null;
      }
      await api.updateUser(token, user.id, payload);
      await onRefresh();
      setStatusMessage(`Updated account settings for ${user.name}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to update user account.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="h-96 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      {/* Portal User Accounts */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Admin &amp; Super Admin Accounts
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Provision institutional portal accounts, assign RBAC roles, or suspend compromised
              sessions immediately
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewSchoolId((prev) => prev || schools[0]?.id || '');
              setCreateOpen(true);
            }}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] self-start sm:self-auto whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Provision Account</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-3">Account</th>
                <th className="py-3 px-3">Assigned School</th>
                <th className="py-3 px-3">Assigned Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Last Sign-In</th>
                <th className="py-3 pl-3 pr-6 text-right">Governance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pl-6 pr-3">
                      <p className="font-medium text-slate-900">
                        {user.name}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-slate-500">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        {user.email} · {user.department}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      {user.role === 'SUPER_ADMIN' ? (
                        <span className="font-medium text-[#1D4ED8]">
                          All Schools (Global Controller)
                        </span>
                      ) : (
                        <select
                          value={user.schoolId || ''}
                          aria-label={`Assigned school for ${user.name}`}
                          onChange={(e) =>
                            handleUpdateUser(user, { schoolId: e.target.value || null })
                          }
                          className="h-8 max-w-[210px] rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                        >
                          {schools.map((sch) => (
                            <option key={sch.id} value={sch.id}>
                              {sch.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={user.role}
                        aria-label={`Role for ${user.name}`}
                        onChange={(e) =>
                          handleUpdateUser(user, { role: e.target.value as Role })
                        }
                        className="h-8 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                      >
                        {ROLES_ORDER.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_METADATA[r].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className={`py-3 px-3 text-xs font-medium ${
                        user.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {user.status === 'active' ? 'Active' : 'Suspended'}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {user.lastLoginAt
                        ? new Date(user.lastLoginAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Never'}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                      {user.status === 'active' ? (
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleUpdateUser(user, { status: 'suspended' })}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800 disabled:opacity-40"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUpdateUser(user, { status: 'active' })}
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Reactivate</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live RBAC Permission Matrix */}
      {policy && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Role-Based Access Control (RBAC) Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Changes take effect immediately on server API middleware. Super Admin root grants
                are protected against lockout.
              </p>
            </div>
            {savingRole && (
              <span className="text-xs font-medium text-[#1D4ED8]">
                Applying {ROLE_METADATA[savingRole].label} policy…
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-4">Permission &amp; Scope</th>
                  {ROLES_ORDER.map((role) => (
                    <th key={role} className="py-3 px-4 text-center whitespace-nowrap">
                      <span className="text-slate-800 font-semibold">
                        {ROLE_METADATA[role].label}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {ALL_PERMISSIONS.map((perm) => (
                  <tr key={perm.key} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 pl-6 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{perm.label}</span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-500">{perm.category}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{perm.description}</p>
                    </td>
                    {ROLES_ORDER.map((role) => {
                      const granted = (policy[role] || []).includes(perm.key);
                      const locked = role === 'SUPER_ADMIN';
                      return (
                        <td key={role} className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            disabled={locked || savingRole === role}
                            onClick={() => handleTogglePermission(role, perm.key)}
                            aria-label={`${perm.label} for ${ROLE_METADATA[role].label}`}
                            aria-pressed={granted}
                            className={`w-7 h-7 rounded inline-flex items-center justify-center border transition-colors ${
                              granted
                                ? locked
                                  ? 'bg-slate-900 border-slate-900 text-white opacity-80 cursor-not-allowed'
                                  : 'bg-[#1D4ED8] border-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                                : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Provision User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Provision Portal Account
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Institutional Email
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Password (min. 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Role)}
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {ROLES_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_METADATA[r].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>
              {newRole !== 'SUPER_ADMIN' && schools.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned School
                  </label>
                  <select
                    required
                    value={newSchoolId || schools[0]?.id || ''}
                    onChange={(e) => setNewSchoolId(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-sm bg-white"
                  >
                    {schools.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.name} ({sch.schoolCode})
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    This account will only be able to access and control records inside the selected
                    school.
                  </p>
                </div>
              )}

              {newRole === 'SUPER_ADMIN' && (
                <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Super Admin accounts hold unrestricted control across all schools, encryption
                    key rotation, RBAC policy, and backup restore privileges.
                  </span>
                </div>
              )}
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="h-9 px-4 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {creating ? 'Provisioning…' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
