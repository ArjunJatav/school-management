import type {
  AnalyticsSummary,
  AuditLogEntry,
  AuthBootstrapStatus,
  AuthSessionResponse,
  BackupScheduleConfig,
  BackupSnapshot,
  EncryptionVaultStatus,
  Permission,
  PortalUser,
  Role,
  RolePolicyMatrix,
  SchoolBoard,
  SchoolRecord,
  StaffSensitiveData,
  StaffView,
  StudentSensitivePii,
  StudentView,
} from '../shared/types';

export class ApiError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // Ignore parse error
    }
    throw new ApiError(message, res.status);
  }

  return (await res.json()) as T;
}

function withSchoolParam(baseUrl: string, schoolId?: string | null, extra?: Record<string, string>) {
  const params = new URLSearchParams();
  if (schoolId) params.set('schoolId', schoolId);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v) params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `${baseUrl}?${qs}` : baseUrl;
}

export const api = {
  getBootstrap: () => requestJson<AuthBootstrapStatus>('/api/auth/bootstrap'),

  setupSuperAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    provisionSampleSchoolAdmin: boolean;
    seedInstitutionalRecords: boolean;
  }) =>
    requestJson<AuthSessionResponse>('/api/auth/setup', {
      method: 'POST',
      body: payload,
    }),

  login: (email: string, password: string) =>
    requestJson<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  getMe: (token: string) =>
    requestJson<{ user: PortalUser; permissions: Permission[] }>('/api/auth/me', {
      token,
    }),

  logout: (token: string) =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    }),

  // Schools (Super Admin controls all schools; School Admin sees own school)
  listSchools: (token: string) =>
    requestJson<{ schools: SchoolRecord[] }>('/api/schools', { token }),

  createSchool: (
    token: string,
    payload: {
      name: string;
      board: SchoolBoard;
      city: string;
      principalName: string;
      contactEmail: string;
      provisionAdmin?: {
        name: string;
        email: string;
        password: string;
      };
    }
  ) =>
    requestJson<{ school: SchoolRecord; adminUser?: PortalUser }>('/api/schools', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateSchool: (
    token: string,
    id: string,
    payload: Partial<{
      name: string;
      board: SchoolBoard;
      city: string;
      principalName: string;
      contactEmail: string;
      status: 'active' | 'suspended';
    }>
  ) =>
    requestJson<{ school: SchoolRecord }>(`/api/schools/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  getAnalytics: (token: string, schoolId?: string | null) =>
    requestJson<AnalyticsSummary>(withSchoolParam('/api/analytics', schoolId), { token }),

  listStudents: (token: string, includePii = false, schoolId?: string | null) =>
    requestJson<{ students: StudentView[] }>(
      withSchoolParam('/api/students', schoolId, includePii ? { includePii: 'true' } : undefined),
      { token }
    ),

  decryptStudentPii: (token: string, id: string) =>
    requestJson<{ student: StudentView }>(`/api/students/${encodeURIComponent(id)}/pii`, {
      token,
    }),

  createStudent: (
    token: string,
    payload: {
      schoolId?: string;
      fullName: string;
      gradeLevel: StudentView['gradeLevel'];
      stream: StudentView['stream'];
      section: string;
      enrollmentStatus: StudentView['enrollmentStatus'];
      attendanceRate: number;
      gpa: number;
      tuitionStatus: StudentView['tuitionStatus'];
      advisorName: string;
      pii: StudentSensitivePii;
    }
  ) =>
    requestJson<{ student: StudentView }>('/api/students', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateStudent: (
    token: string,
    id: string,
    payload: Partial<{
      schoolId: string;
      fullName: string;
      gradeLevel: StudentView['gradeLevel'];
      stream: StudentView['stream'];
      section: string;
      enrollmentStatus: StudentView['enrollmentStatus'];
      attendanceRate: number;
      gpa: number;
      tuitionStatus: StudentView['tuitionStatus'];
      advisorName: string;
      pii: StudentSensitivePii;
    }>
  ) =>
    requestJson<{ student: StudentView }>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  deleteStudent: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  listStaff: (token: string, schoolId?: string | null) =>
    requestJson<{ staff: StaffView[] }>(withSchoolParam('/api/staff', schoolId), { token }),

  createStaff: (
    token: string,
    payload: {
      schoolId?: string;
      fullName: string;
      email: string;
      title: string;
      department: StaffView['department'];
      employmentType: StaffView['employmentType'];
      status: StaffView['status'];
      classesAssigned: number;
      clearanceLevel: StaffView['clearanceLevel'];
      sensitive: StaffSensitiveData;
    }
  ) =>
    requestJson<{ staff: StaffView }>('/api/staff', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateStaff: (
    token: string,
    id: string,
    payload: Partial<{
      schoolId: string;
      fullName: string;
      email: string;
      title: string;
      department: StaffView['department'];
      employmentType: StaffView['employmentType'];
      status: StaffView['status'];
      classesAssigned: number;
      clearanceLevel: StaffView['clearanceLevel'];
      sensitive: StaffSensitiveData;
    }>
  ) =>
    requestJson<{ staff: StaffView }>(`/api/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  deleteStaff: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(`/api/staff/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  getRbacPolicy: (token: string) =>
    requestJson<{ policy: RolePolicyMatrix }>('/api/rbac/policy', { token }),

  updateRbacPolicy: (token: string, role: Role, permissions: Permission[]) =>
    requestJson<{ policy: RolePolicyMatrix }>(`/api/rbac/policy/${encodeURIComponent(role)}`, {
      method: 'PUT',
      token,
      body: { permissions },
    }),

  listUsers: (token: string) =>
    requestJson<{ users: PortalUser[] }>('/api/users', { token }),

  createUser: (
    token: string,
    payload: {
      name: string;
      email: string;
      password: string;
      role: Role;
      schoolId: string | null;
      department: string;
    }
  ) =>
    requestJson<{ user: PortalUser }>('/api/users', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateUser: (
    token: string,
    id: string,
    payload: {
      role?: Role;
      schoolId?: string | null;
      status?: 'active' | 'suspended';
      department?: string;
    }
  ) =>
    requestJson<{ user: PortalUser }>(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  getEncryptionStatus: (token: string) =>
    requestJson<EncryptionVaultStatus>('/api/security/encryption', { token }),

  rotateEncryptionKey: (token: string) =>
    requestJson<EncryptionVaultStatus>('/api/security/encryption/rotate', {
      method: 'POST',
      token,
    }),

  getBackups: (token: string) =>
    requestJson<{ schedule: BackupScheduleConfig; backups: BackupSnapshot[] }>('/api/backups', {
      token,
    }),

  updateBackupSchedule: (
    token: string,
    payload: {
      enabled?: boolean;
      utcHour?: number;
      utcMinute?: number;
      retentionDays?: 7 | 14 | 30 | 90;
    }
  ) =>
    requestJson<{ schedule: BackupScheduleConfig }>('/api/backups/schedule', {
      method: 'PUT',
      token,
      body: payload,
    }),

  runBackupNow: (token: string) =>
    requestJson<{ snapshot: BackupSnapshot }>('/api/backups/run', {
      method: 'POST',
      token,
    }),

  verifyBackup: (token: string, id: string) =>
    requestJson<{ valid: boolean; snapshot: BackupSnapshot }>(
      `/api/backups/${encodeURIComponent(id)}/verify`,
      {
        method: 'POST',
        token,
      }
    ),

  restoreBackup: (token: string, id: string) =>
    requestJson<{ restoredCounts: BackupSnapshot['recordCounts'] }>(
      `/api/backups/${encodeURIComponent(id)}/restore`,
      {
        method: 'POST',
        token,
      }
    ),

  downloadBackupArchive: async (token: string, id: string, filename: string) => {
    const res = await fetch(`/api/backups/${encodeURIComponent(id)}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new ApiError('Failed to download encrypted backup archive.', res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  listAuditLogs: (token: string, category = 'ALL', search = '', schoolId?: string | null) => {
    const extra: Record<string, string> = {};
    if (category && category !== 'ALL') extra.category = category;
    if (search.trim()) extra.search = search.trim();
    return requestJson<{ logs: AuditLogEntry[] }>(
      withSchoolParam('/api/audit-logs', schoolId, extra),
      { token }
    );
  },
};

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (value: string | number) => {
    let str = String(value ?? '');
    if (typeof value === 'string' && /^[=+@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
