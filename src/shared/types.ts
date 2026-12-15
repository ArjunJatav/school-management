export type Role = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'DEPARTMENT_HEAD' | 'AUDITOR';

export type Permission =
  | 'view_analytics'
  | 'manage_students'
  | 'view_student_pii'
  | 'manage_staff'
  | 'view_staff_compensation'
  | 'export_reports'
  | 'manage_schools'
  | 'manage_rbac'
  | 'manage_users'
  | 'manage_encryption'
  | 'manage_backups'
  | 'view_audit_logs';

export const ALL_PERMISSIONS: {
  key: Permission;
  label: string;
  category: 'School Operations' | 'Sensitive Data' | 'Super Admin Platform Control';
  description: string;
}[] = [
  {
    key: 'view_analytics',
    label: 'School Analytics',
    category: 'School Operations',
    description: 'Access enrollment, attendance, academic, stream, and staffing dashboards.',
  },
  {
    key: 'manage_students',
    label: 'Manage Students (LKG–12)',
    category: 'School Operations',
    description: 'Enroll, edit, promote, or archive student profiles across all classes and streams.',
  },
  {
    key: 'manage_staff',
    label: 'Manage Teachers & Staff',
    category: 'School Operations',
    description: 'Add, update, or reassign teachers and administrative staff.',
  },
  {
    key: 'export_reports',
    label: 'Export School Reports',
    category: 'School Operations',
    description: 'Generate structured CSV rosters for authorized operations.',
  },
  {
    key: 'view_student_pii',
    label: 'Access Student PII',
    category: 'Sensitive Data',
    description: 'Decrypt guardian phone, home address, and medical notes (audit-logged).',
  },
  {
    key: 'view_staff_compensation',
    label: 'Access Staff Payroll',
    category: 'Sensitive Data',
    description: 'View encrypted salary bands, payroll identifiers, and tax references.',
  },
  {
    key: 'manage_schools',
    label: 'Multi-School Control',
    category: 'Super Admin Platform Control',
    description: 'Onboard, configure, suspend, and access data across all schools on the panel.',
  },
  {
    key: 'manage_users',
    label: 'Admin & User Accounts',
    category: 'Super Admin Platform Control',
    description: 'Provision, suspend, or assign School Admins and staff portal accounts.',
  },
  {
    key: 'manage_rbac',
    label: 'RBAC Policy Matrix',
    category: 'Super Admin Platform Control',
    description: 'Modify permission assignments across institutional roles.',
  },
  {
    key: 'manage_encryption',
    label: 'Encryption & Key Vault',
    category: 'Super Admin Platform Control',
    description: 'Inspect AES-256-GCM envelopes and trigger master key rotations.',
  },
  {
    key: 'manage_backups',
    label: 'Daily Backups & Restore',
    category: 'Super Admin Platform Control',
    description: 'Schedule daily snapshots, verify integrity, download archives, and restore.',
  },
  {
    key: 'view_audit_logs',
    label: 'Security Audit Trail',
    category: 'Super Admin Platform Control',
    description: 'Inspect immutable access, decryption, backup, and role change records.',
  },
];

export const ROLE_METADATA: Record<
  Role,
  { label: string; scope: string; panelLabel: string }
> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    scope: 'Platform controller with unrestricted access to all schools, data, RBAC, encryption, and backups',
    panelLabel: 'Super Admin Panel',
  },
  SCHOOL_ADMIN: {
    label: 'School Admin',
    scope: 'Full control over assigned school — all students (LKG–12), teachers, staff, payroll, and analytics',
    panelLabel: 'School Admin Panel',
  },
  DEPARTMENT_HEAD: {
    label: 'Department Head',
    scope: 'Assigned school academic oversight, student records, and non-payroll staff roster',
    panelLabel: 'Department Panel',
  },
  AUDITOR: {
    label: 'Compliance Auditor',
    scope: 'Read-only verification of assigned school analytics and audit logs',
    panelLabel: 'Audit Panel',
  },
};

export type RolePolicyMatrix = Record<Role, Permission[]>;

export type SchoolBoard = 'CBSE' | 'ICSE' | 'IB' | 'State Board';

export interface SchoolRecord {
  id: string;
  schoolCode: string;
  name: string;
  board: SchoolBoard;
  city: string;
  principalName: string;
  contactEmail: string;
  status: 'active' | 'suspended';
  createdAt: string;
  studentCount?: number;
  staffCount?: number;
  adminCount?: number;
}

export interface PortalUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  schoolId: string | null;
  schoolName: string;
  department: string;
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt: string | null;
}

export interface EncryptedEnvelope {
  alg: 'AES-256-GCM';
  keyVersion: number;
  iv: string;
  authTag: string;
  ciphertext: string;
}

export const CLASS_LEVELS = [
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
] as const;

export type ClassLevel = (typeof CLASS_LEVELS)[number];

export const ACADEMIC_STREAMS = [
  'General',
  'Science (PCM)',
  'Science (PCB)',
  'Commerce',
  'Arts / Humanities',
  'Vocational / Computer Science',
] as const;

export type AcademicStream = (typeof ACADEMIC_STREAMS)[number];

export type SchoolWing =
  | 'ALL'
  | 'PRE_PRIMARY'
  | 'PRIMARY'
  | 'MIDDLE'
  | 'SECONDARY'
  | 'SENIOR_SECONDARY';

export const SCHOOL_WINGS: {
  id: SchoolWing;
  label: string;
  classes: readonly ClassLevel[];
}[] = [
  { id: 'ALL', label: 'All Classes', classes: CLASS_LEVELS },
  { id: 'PRE_PRIMARY', label: 'LKG–UKG', classes: ['LKG', 'UKG'] },
  {
    id: 'PRIMARY',
    label: 'Class 1–5',
    classes: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
  },
  {
    id: 'MIDDLE',
    label: 'Class 6–8',
    classes: ['Class 6', 'Class 7', 'Class 8'],
  },
  { id: 'SECONDARY', label: 'Class 9–10', classes: ['Class 9', 'Class 10'] },
  { id: 'SENIOR_SECONDARY', label: 'Class 11–12', classes: ['Class 11', 'Class 12'] },
];

export interface StudentSensitivePii {
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  homeAddress: string;
  medicalNotes: string;
}

export interface StudentView {
  id: string;
  schoolId: string;
  schoolName: string;
  studentCode: string;
  fullName: string;
  gradeLevel: ClassLevel;
  stream: AcademicStream;
  section: string;
  enrollmentStatus: 'Active' | 'Probation' | 'On Leave' | 'Graduated';
  attendanceRate: number;
  gpa: number;
  tuitionStatus: 'Paid' | 'Pending' | 'Scholarship';
  enrolledDate: string;
  advisorName: string;
  piiEncrypted: boolean;
  keyVersion: number;
  cipherPreview: string;
  pii?: StudentSensitivePii;
}

export interface StaffSensitiveData {
  annualSalary: number;
  payrollId: string;
  personalPhone: string;
  emergencyContact: string;
  taxReference: string;
}

export interface StaffView {
  id: string;
  schoolId: string;
  schoolName: string;
  employeeCode: string;
  fullName: string;
  email: string;
  title: string;
  department: 'STEM' | 'Humanities' | 'Arts' | 'Athletics' | 'Administration';
  employmentType: 'Full-Time' | 'Part-Time' | 'Contract';
  status: 'Active' | 'On Leave' | 'Inactive';
  hireDate: string;
  classesAssigned: number;
  clearanceLevel: 'Standard' | 'Elevated' | 'Executive';
  sensitiveEncrypted: boolean;
  keyVersion: number;
  cipherPreview: string;
  sensitive?: StaffSensitiveData;
}

export interface BackupSnapshot {
  id: string;
  filename: string;
  type: 'automated_daily' | 'manual' | 'pre_restore';
  createdAt: string;
  createdBy: string;
  sizeBytes: number;
  cipher: 'AES-256-GCM';
  keyVersion: number;
  sha256Checksum: string;
  recordCounts: {
    schools?: number;
    students: number;
    staff: number;
    users: number;
    auditLogs: number;
  };
  status: 'verified' | 'failed';
  lastVerifiedAt: string;
}

export interface BackupScheduleConfig {
  enabled: boolean;
  utcHour: number;
  utcMinute: number;
  retentionDays: 7 | 14 | 30 | 90;
  lastAutomatedRunAt: string | null;
  nextScheduledRunAt: string;
}

export interface EncryptionVaultStatus {
  algorithm: 'AES-256-GCM';
  keyDerivation: 'HKDF-SHA256 / scrypt-KDF';
  keySource: 'environment_secret' | 'runtime_ephemeral';
  activeKeyVersion: number;
  keyFingerprint: string;
  lastRotatedAt: string;
  totalEncryptedRecords: number;
  encryptedStudentCount: number;
  encryptedStaffCount: number;
  encryptedBackupCount: number;
  rotationHistory: {
    version: number;
    rotatedAt: string;
    rotatedBy: string;
    recordsReEncrypted: number;
    fingerprint: string;
  }[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  schoolId: string | null;
  schoolName: string;
  actorId: string;
  actorName: string;
  actorRole: Role | 'SYSTEM';
  action: string;
  category: 'AUTH' | 'SCHOOLS' | 'STUDENTS' | 'STAFF' | 'RBAC' | 'ENCRYPTION' | 'BACKUP' | 'SECURITY';
  target: string;
  outcome: 'SUCCESS' | 'DENIED' | 'WARNING';
  details: string;
}

export interface AnalyticsSummary {
  scopeLabel: string;
  schoolCount: number;
  kpis: {
    totalStudents: number;
    activeStudents: number;
    totalStaff: number;
    activeStaff: number;
    avgAttendance: number;
    avgGpa: number;
    honorRollRate: number;
    tuitionCollectedRate: number;
    studentFacultyRatio: number;
  };
  monthlyTrends: {
    month: string;
    enrollment: number;
    attendance: number;
    targetAttendance: number;
  }[];
  departmentStats: {
    department: string;
    staffCount: number;
    classesCount: number;
    avgTenureYears: number;
  }[];
  gradeDistribution: {
    grade: string;
    students: number;
    avgGpa: number;
    avgAttendance: number;
  }[];
  streamDistribution: {
    stream: string;
    students: number;
    avgGpa: number;
    avgAttendance: number;
  }[];
  schoolBreakdown: {
    schoolId: string;
    schoolCode: string;
    schoolName: string;
    board: SchoolBoard;
    city: string;
    status: 'active' | 'suspended';
    students: number;
    staff: number;
    avgAttendance: number;
    avgGpa: number;
    tuitionCollectedRate: number;
  }[];
  tuitionBreakdown: {
    status: string;
    count: number;
  }[];
  securityPosture: {
    encryptedRecords: number;
    activeKeyVersion: number;
    backupCount: number;
    lastBackupAt: string | null;
    dailyBackupEnabled: boolean;
    recentDeniedAttempts: number;
    auditEventCount: number;
  };
}

export interface AuthBootstrapStatus {
  initialized: boolean;
  envPasscodeConfigured: boolean;
  suggestedSuperAdminEmail: string;
}

export interface AuthSessionResponse {
  token: string;
  user: PortalUser;
  permissions: Permission[];
  expiresAt: string;
}
