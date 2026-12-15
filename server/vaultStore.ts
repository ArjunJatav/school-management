import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  ACADEMIC_STREAMS,
  CLASS_LEVELS,
  type AcademicStream,
  type AnalyticsSummary,
  type AuditLogEntry,
  type BackupScheduleConfig,
  type BackupSnapshot,
  type ClassLevel,
  type EncryptedEnvelope,
  type EncryptionVaultStatus,
  type Permission,
  type PortalUser,
  type Role,
  type RolePolicyMatrix,
  type SchoolBoard,
  type SchoolRecord,
  type StaffSensitiveData,
  type StaffView,
  type StudentSensitivePii,
  type StudentView,
} from '../src/shared/types.ts';
import { CryptoVault } from './cryptoVault.ts';
import { DEFAULT_ROLE_POLICY, SEED_SCHOOLS, SEED_STAFF, SEED_STUDENTS } from './seedData.ts';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  schoolId: string | null;
  department: string;
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt: string | null;
  passwordHash: string;
}

interface StoredStudent {
  id: string;
  schoolId: string;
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
  piiEnvelope: EncryptedEnvelope;
}

interface StoredStaff {
  id: string;
  schoolId: string;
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
  sensitiveEnvelope: EncryptedEnvelope;
}

interface VaultState {
  initialized: boolean;
  activeKeyVersion: number;
  lastRotatedAt: string;
  rotationHistory: {
    version: number;
    rotatedAt: string;
    rotatedBy: string;
    recordsReEncrypted: number;
    fingerprint: string;
  }[];
  schools: SchoolRecord[];
  users: StoredUser[];
  rolePolicy: RolePolicyMatrix;
  students: StoredStudent[];
  staff: StoredStaff[];
  auditLogs: AuditLogEntry[];
  backupSchedule: BackupScheduleConfig;
  backups: BackupSnapshot[];
}

interface EncryptedBackupArchive {
  format: 'SCHOLAVAULT_ENCRYPTED_BACKUP_V1';
  backupId: string;
  createdAt: string;
  createdBy: string;
  type: 'automated_daily' | 'manual' | 'pre_restore';
  keyVersion: number;
  sha256Checksum: string;
  envelope: EncryptedEnvelope;
}

interface ActiveSession {
  sid: string;
  userId: string;
  expiresAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
const VAULT_FILE = path.resolve(DATA_DIR, 'vault.enc.json');
const SAFE_BACKUP_FILENAME_RE = /^backup-[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9-]+-[a-z0-9-]+\.svbak$/;

function computeNextScheduledRun(utcHour: number, utcMinute: number): string {
  const now = new Date();
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      utcHour,
      utcMinute,
      0,
      0
    )
  );
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

export class VaultStore {
  public readonly cryptoVault: CryptoVault;
  private state: VaultState;
  private readonly sessions = new Map<string, ActiveSession>();
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.cryptoVault = new CryptoVault();
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    this.state = this.loadOrCreateEmptyState();
    this.startDailyBackupScheduler();
  }

  private createEmptyState(): VaultState {
    const now = new Date().toISOString();
    return {
      initialized: false,
      activeKeyVersion: 1,
      lastRotatedAt: now,
      rotationHistory: [
        {
          version: 1,
          rotatedAt: now,
          rotatedBy: 'System Initialization',
          recordsReEncrypted: 0,
          fingerprint: this.cryptoVault.getKeyFingerprint(1),
        },
      ],
      schools: [],
      users: [],
      rolePolicy: structuredClone(DEFAULT_ROLE_POLICY),
      students: [],
      staff: [],
      auditLogs: [],
      backupSchedule: {
        enabled: true,
        utcHour: 2,
        utcMinute: 0,
        retentionDays: 30,
        lastAutomatedRunAt: null,
        nextScheduledRunAt: computeNextScheduledRun(2, 0),
      },
      backups: [],
    };
  }

  private loadOrCreateEmptyState(): VaultState {
    if (fs.existsSync(VAULT_FILE)) {
      try {
        const raw = fs.readFileSync(VAULT_FILE, 'utf8');
        const envelope = JSON.parse(raw) as EncryptedEnvelope;
        const parsed = this.cryptoVault.decryptJson<VaultState>(envelope);
        if (parsed && typeof parsed.initialized === 'boolean') {
          // Ensure schools array exists for legacy vaults
          if (!Array.isArray(parsed.schools) || parsed.schools.length === 0) {
            const fallback = SEED_SCHOOLS[0];
            parsed.schools = [
              {
                id: fallback.id,
                schoolCode: fallback.schoolCode,
                name: fallback.name,
                board: fallback.board,
                city: fallback.city,
                principalName: fallback.principalName,
                contactEmail: fallback.contactEmail,
                status: 'active',
                createdAt: new Date().toISOString(),
              },
            ];
          }
          const defaultSchoolId = parsed.schools[0].id;

          // Ensure rolePolicy includes manage_schools for SUPER_ADMIN
          if (parsed.rolePolicy?.SUPER_ADMIN && !parsed.rolePolicy.SUPER_ADMIN.includes('manage_schools')) {
            parsed.rolePolicy.SUPER_ADMIN.push('manage_schools');
          }

          if (Array.isArray(parsed.users)) {
            parsed.users = parsed.users.map((u) => ({
              ...u,
              schoolId: u.role === 'SUPER_ADMIN' ? null : u.schoolId || defaultSchoolId,
            }));
          }

          if (Array.isArray(parsed.students)) {
            parsed.students = parsed.students.map((st) => {
              const rawGrade = String(st.gradeLevel || 'Class 10');
              const mappedGrade = rawGrade.startsWith('Grade ')
                ? (rawGrade.replace('Grade ', 'Class ') as ClassLevel)
                : CLASS_LEVELS.includes(rawGrade as ClassLevel)
                ? (rawGrade as ClassLevel)
                : 'Class 10';
              const mappedStream = ACADEMIC_STREAMS.includes(st.stream)
                ? st.stream
                : mappedGrade === 'Class 11' || mappedGrade === 'Class 12'
                ? 'Science (PCM)'
                : 'General';
              return {
                ...st,
                schoolId: st.schoolId || defaultSchoolId,
                gradeLevel: mappedGrade,
                stream: mappedStream,
              };
            });
          }

          if (Array.isArray(parsed.staff)) {
            parsed.staff = parsed.staff.map((st) => ({
              ...st,
              schoolId: st.schoolId || defaultSchoolId,
            }));
          }

          if (Array.isArray(parsed.auditLogs)) {
            parsed.auditLogs = parsed.auditLogs.map((l) => ({
              ...l,
              schoolId: l.schoolId ?? null,
              schoolName: l.schoolName || 'Platform',
            }));
          }

          parsed.backupSchedule.nextScheduledRunAt = computeNextScheduledRun(
            parsed.backupSchedule.utcHour,
            parsed.backupSchedule.utcMinute
          );
          return parsed;
        }
      } catch {
        // Ephemeral key restarted or stale encrypted file; start clean.
      }
    }
    return this.createEmptyState();
  }

  private persist(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const envelope = this.cryptoVault.encryptJson(this.state, this.state.activeKeyVersion);
    const tmpFile = `${VAULT_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(envelope, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, VAULT_FILE);
  }

  private resolveSafeBackupPath(filename: string): string {
    if (!SAFE_BACKUP_FILENAME_RE.test(filename)) {
      throw new Error('Invalid backup filename');
    }
    const resolved = path.resolve(BACKUPS_DIR, filename);
    if (!resolved.startsWith(BACKUPS_DIR + path.sep)) {
      throw new Error('Backup path outside confined directory');
    }
    return resolved;
  }

  public getSchoolName(schoolId: string | null | undefined): string {
    if (!schoolId) return 'All Schools (Platform)';
    const school = this.state.schools.find((s) => s.id === schoolId);
    return school ? school.name : 'Unknown School';
  }

  public getSchoolById(schoolId: string): SchoolRecord | null {
    return this.state.schools.find((s) => s.id === schoolId) || null;
  }

  public appendAudit(
    entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'schoolId' | 'schoolName'> & {
      schoolId?: string | null;
    }
  ): AuditLogEntry {
    const resolvedSchoolId = entry.schoolId ?? null;
    const record: AuditLogEntry = {
      id: `AUD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      timestamp: new Date().toISOString(),
      schoolId: resolvedSchoolId,
      schoolName: resolvedSchoolId ? this.getSchoolName(resolvedSchoolId) : 'Platform',
      actorId: entry.actorId,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      action: entry.action,
      category: entry.category,
      target: entry.target,
      outcome: entry.outcome,
      details: entry.details,
    };
    this.state.auditLogs.unshift(record);
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
    return record;
  }

  public isInitialized(): boolean {
    return this.state.initialized && this.state.users.length > 0;
  }

  public getBootstrapStatus() {
    return {
      initialized: this.isInitialized(),
      envPasscodeConfigured: this.cryptoVault.hasEnvPasscode(),
      suggestedSuperAdminEmail: 'superadmin@northbridge.edu',
    };
  }

  public claimInitialSuperAdmin(params: {
    name: string;
    email: string;
    password: string;
    provisionSampleSchoolAdmin: boolean;
    seedInstitutionalRecords: boolean;
  }): { user: PortalUser; token: string; expiresAt: string; permissions: Permission[] } {
    if (this.isInitialized()) {
      throw new Error('Institutional vault is already initialized');
    }

    const now = new Date().toISOString();

    // Always create schools (all 3 if seeding records/admins, or primary school)
    const schoolsToCreate =
      params.seedInstitutionalRecords || params.provisionSampleSchoolAdmin
        ? SEED_SCHOOLS
        : [SEED_SCHOOLS[0]];

    this.state.schools = schoolsToCreate.map((s) => ({
      id: s.id,
      schoolCode: s.schoolCode,
      name: s.name,
      board: s.board,
      city: s.city,
      principalName: s.principalName,
      contactEmail: s.contactEmail,
      status: 'active',
      createdAt: now,
    }));

    const superAdmin: StoredUser = {
      id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      role: 'SUPER_ADMIN',
      schoolId: null,
      department: 'Platform Governance',
      status: 'active',
      createdAt: now,
      lastLoginAt: now,
      passwordHash: this.cryptoVault.hashPassword(params.password),
    };

    this.state.users = [superAdmin];
    this.state.initialized = true;

    if (params.provisionSampleSchoolAdmin) {
      // Provision dedicated School Admin for each onboarded school
      for (const sch of schoolsToCreate) {
        this.state.users.push({
          id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          name: sch.principalName,
          email: sch.adminEmail,
          role: 'SCHOOL_ADMIN',
          schoolId: sch.id,
          department: 'School Administration',
          status: 'active',
          createdAt: now,
          lastLoginAt: null,
          passwordHash: this.cryptoVault.hashPassword(params.password),
        });
      }
    }

    if (params.seedInstitutionalRecords) {
      const schoolIds = this.state.schools.map((s) => s.id);
      this.state.staff = SEED_STAFF.map((item, idx) => ({
        id: `STF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        schoolId: item.schoolId || schoolIds[idx % schoolIds.length],
        employeeCode: item.employeeCode,
        fullName: item.fullName,
        email: item.email,
        title: item.title,
        department: item.department,
        employmentType: item.employmentType,
        status: item.status,
        hireDate: item.hireDate,
        classesAssigned: item.classesAssigned,
        clearanceLevel: item.clearanceLevel,
        sensitiveEnvelope: this.cryptoVault.encryptJson(
          item.sensitive,
          this.state.activeKeyVersion
        ),
      }));

      this.state.students = SEED_STUDENTS.map((item, idx) => ({
        id: `STU-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        schoolId: item.schoolId || schoolIds[idx % schoolIds.length],
        studentCode: item.studentCode,
        fullName: item.fullName,
        gradeLevel: item.gradeLevel,
        stream: item.stream,
        section: item.section,
        enrollmentStatus: item.enrollmentStatus,
        attendanceRate: item.attendanceRate,
        gpa: item.gpa,
        tuitionStatus: item.tuitionStatus,
        enrolledDate: item.enrolledDate,
        advisorName: item.advisorName,
        piiEnvelope: this.cryptoVault.encryptJson(item.pii, this.state.activeKeyVersion),
      }));
    }

    this.state.rotationHistory[0].recordsReEncrypted =
      this.state.students.length + this.state.staff.length;

    this.appendAudit({
      schoolId: null,
      actorId: superAdmin.id,
      actorName: superAdmin.name,
      actorRole: 'SUPER_ADMIN',
      action: 'PLATFORM_VAULT_INITIALIZED',
      category: 'SECURITY',
      target: `${this.state.schools.length} Schools`,
      outcome: 'SUCCESS',
      details: `Super Admin claimed multi-school controller vault (${this.state.schools.length} schools, ${this.state.students.length} students, ${this.state.staff.length} staff encrypted with AES-256-GCM v${this.state.activeKeyVersion}).`,
    });

    this.createBackup('automated_daily', {
      id: 'SYSTEM',
      name: 'Automated Daily Scheduler',
      role: 'SYSTEM',
    });

    this.persist();
    return this.issueSession(superAdmin);
  }

  public authenticate(email: string, password: string) {
    const normalized = email.trim().toLowerCase();
    const user = this.state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) {
      this.appendAudit({
        schoolId: null,
        actorId: 'ANONYMOUS',
        actorName: normalized || 'Unknown',
        actorRole: 'SYSTEM',
        action: 'AUTH_LOGIN_FAILED',
        category: 'AUTH',
        target: normalized || 'Unknown Account',
        outcome: 'DENIED',
        details: 'Sign-in rejected: account not found.',
      });
      this.persist();
      return null;
    }

    if (user.status !== 'active') {
      this.appendAudit({
        schoolId: user.schoolId,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'AUTH_LOGIN_BLOCKED',
        category: 'AUTH',
        target: user.email,
        outcome: 'DENIED',
        details: 'Sign-in blocked: account is suspended.',
      });
      this.persist();
      throw new Error('This account has been suspended by the Super Admin.');
    }

    if (user.schoolId) {
      const assignedSchool = this.getSchoolById(user.schoolId);
      if (!assignedSchool || assignedSchool.status !== 'active') {
        this.appendAudit({
          schoolId: user.schoolId,
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          action: 'AUTH_SCHOOL_SUSPENDED',
          category: 'AUTH',
          target: assignedSchool?.name || user.schoolId,
          outcome: 'DENIED',
          details: 'Sign-in blocked because the assigned school is suspended.',
        });
        this.persist();
        throw new Error('Your assigned school portal is currently suspended by the Super Admin.');
      }
    }

    const envOverrideValid =
      user.role === 'SUPER_ADMIN' && this.cryptoVault.verifyEnvPasscode(password);
    const hashValid = this.cryptoVault.verifyPassword(password, user.passwordHash);

    if (!envOverrideValid && !hashValid) {
      this.appendAudit({
        schoolId: user.schoolId,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'AUTH_LOGIN_FAILED',
        category: 'AUTH',
        target: user.email,
        outcome: 'DENIED',
        details: 'Sign-in rejected: invalid credentials.',
      });
      this.persist();
      return null;
    }

    user.lastLoginAt = new Date().toISOString();
    this.appendAudit({
      schoolId: user.schoolId,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      category: 'AUTH',
      target: user.email,
      outcome: 'SUCCESS',
      details: `Authenticated into ${user.role} session (${this.getSchoolName(user.schoolId)}).`,
    });
    this.persist();
    return this.issueSession(user);
  }

  private issueSession(user: StoredUser) {
    const sid = crypto.randomBytes(16).toString('hex');
    const exp = Date.now() + 8 * 60 * 60 * 1000;
    this.sessions.set(sid, { sid, userId: user.id, expiresAt: exp });
    const token = this.cryptoVault.signToken({ sid, uid: user.id, exp });
    return {
      token,
      user: this.toPublicUser(user),
      permissions: this.getPermissionsForRole(user.role),
      expiresAt: new Date(exp).toISOString(),
    };
  }

  public verifyBearerToken(
    token: string
  ): { user: PortalUser; sid: string; permissions: Permission[] } | null {
    const verified = this.cryptoVault.verifyToken(token);
    if (!verified) return null;
    const session = this.sessions.get(verified.sid);
    if (!session || session.userId !== verified.uid || Date.now() > session.expiresAt) {
      this.sessions.delete(verified.sid);
      return null;
    }
    const user = this.state.users.find((u) => u.id === verified.uid);
    if (!user || user.status !== 'active') {
      this.sessions.delete(verified.sid);
      return null;
    }
    if (user.schoolId) {
      const sch = this.getSchoolById(user.schoolId);
      if (!sch || sch.status !== 'active') {
        this.sessions.delete(verified.sid);
        return null;
      }
    }
    return {
      user: this.toPublicUser(user),
      sid: verified.sid,
      permissions: this.getPermissionsForRole(user.role),
    };
  }

  public revokeSession(sid: string, actor?: PortalUser): void {
    this.sessions.delete(sid);
    if (actor) {
      this.appendAudit({
        schoolId: actor.schoolId,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'AUTH_LOGOUT',
        category: 'AUTH',
        target: actor.email,
        outcome: 'SUCCESS',
        details: 'Session token revoked server-side.',
      });
      this.persist();
    }
  }

  public revokeAllUserSessions(userId: string): number {
    let count = 0;
    for (const [sid, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(sid);
        count++;
      }
    }
    return count;
  }

  public revokeSchoolSessions(schoolId: string): number {
    const affectedUserIds = new Set(
      this.state.users.filter((u) => u.schoolId === schoolId).map((u) => u.id)
    );
    let count = 0;
    for (const [sid, session] of this.sessions.entries()) {
      if (affectedUserIds.has(session.userId)) {
        this.sessions.delete(sid);
        count++;
      }
    }
    return count;
  }

  public getPermissionsForRole(role: Role): Permission[] {
    return [...(this.state.rolePolicy[role] || [])];
  }

  public hasPermission(role: Role, permission: Permission): boolean {
    return (this.state.rolePolicy[role] || []).includes(permission);
  }

  private toPublicUser(user: StoredUser): PortalUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      schoolId: user.schoolId,
      schoolName: this.getSchoolName(user.schoolId),
      department: user.department,
      status: user.status,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    };
  }

  // --- Schools Management (Super Admin Platform Controller) ---
  public listSchools(schoolScopeId: string | null): SchoolRecord[] {
    const list = schoolScopeId
      ? this.state.schools.filter((s) => s.id === schoolScopeId)
      : this.state.schools;
    return list.map((sch) => ({
      ...sch,
      studentCount: this.state.students.filter((st) => st.schoolId === sch.id).length,
      staffCount: this.state.staff.filter((sf) => sf.schoolId === sch.id).length,
      adminCount: this.state.users.filter(
        (u) => u.schoolId === sch.id && u.role === 'SCHOOL_ADMIN'
      ).length,
    }));
  }

  public createSchool(
    input: {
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
    },
    actor: PortalUser
  ): { school: SchoolRecord; adminUser?: PortalUser } {
    const now = new Date().toISOString();
    const nextCodeNum = 101 + this.state.schools.length;
    const school: SchoolRecord = {
      id: `SCH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      schoolCode: `SCH-${nextCodeNum}`,
      name: input.name.trim(),
      board: input.board,
      city: input.city.trim(),
      principalName: input.principalName.trim(),
      contactEmail: input.contactEmail.trim().toLowerCase(),
      status: 'active',
      createdAt: now,
    };

    if (input.provisionAdmin) {
      const normalized = input.provisionAdmin.email.trim().toLowerCase();
      if (this.state.users.some((u) => u.email.toLowerCase() === normalized)) {
        throw new Error('A portal account with that School Admin email already exists.');
      }
    }

    this.state.schools.push(school);

    let createdAdmin: PortalUser | undefined;
    if (input.provisionAdmin) {
      const adminRecord: StoredUser = {
        id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        name: input.provisionAdmin.name.trim(),
        email: input.provisionAdmin.email.trim().toLowerCase(),
        role: 'SCHOOL_ADMIN',
        schoolId: school.id,
        department: 'School Administration',
        status: 'active',
        createdAt: now,
        lastLoginAt: null,
        passwordHash: this.cryptoVault.hashPassword(input.provisionAdmin.password),
      };
      this.state.users.push(adminRecord);
      createdAdmin = this.toPublicUser(adminRecord);
    }

    this.appendAudit({
      schoolId: school.id,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'SCHOOL_ONBOARDED',
      category: 'SCHOOLS',
      target: `${school.schoolCode} (${school.name})`,
      outcome: 'SUCCESS',
      details: `Onboarded ${school.name} (${school.board}, ${school.city})${
        createdAdmin ? ` with School Admin ${createdAdmin.email}` : ''
      }.`,
    });
    this.persist();

    return {
      school: { ...school, studentCount: 0, staffCount: 0, adminCount: createdAdmin ? 1 : 0 },
      adminUser: createdAdmin,
    };
  }

  public updateSchool(
    id: string,
    input: Partial<{
      name: string;
      board: SchoolBoard;
      city: string;
      principalName: string;
      contactEmail: string;
      status: 'active' | 'suspended';
    }>,
    actor: PortalUser
  ): SchoolRecord | null {
    const school = this.state.schools.find((s) => s.id === id);
    if (!school) return null;

    if (typeof input.name === 'string' && input.name.trim()) school.name = input.name.trim();
    if (input.board) school.board = input.board;
    if (typeof input.city === 'string' && input.city.trim()) school.city = input.city.trim();
    if (typeof input.principalName === 'string' && input.principalName.trim()) {
      school.principalName = input.principalName.trim();
    }
    if (typeof input.contactEmail === 'string' && input.contactEmail.trim()) {
      school.contactEmail = input.contactEmail.trim().toLowerCase();
    }
    if (input.status) {
      school.status = input.status;
      if (input.status === 'suspended') {
        this.revokeSchoolSessions(school.id);
      }
    }

    this.appendAudit({
      schoolId: school.id,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: input.status === 'suspended' ? 'SCHOOL_SUSPENDED' : 'SCHOOL_UPDATED',
      category: 'SCHOOLS',
      target: `${school.schoolCode} (${school.name})`,
      outcome: input.status === 'suspended' ? 'WARNING' : 'SUCCESS',
      details: `Updated school settings (status: ${school.status}).`,
    });
    this.persist();

    return {
      ...school,
      studentCount: this.state.students.filter((st) => st.schoolId === school.id).length,
      staffCount: this.state.staff.filter((sf) => sf.schoolId === school.id).length,
      adminCount: this.state.users.filter(
        (u) => u.schoolId === school.id && u.role === 'SCHOOL_ADMIN'
      ).length,
    };
  }

  // --- Students (Tenant-Scoped) ---
  public listStudents(
    schoolScopeId: string | null,
    includePii: boolean,
    actor?: PortalUser
  ): StudentView[] {
    const scoped = schoolScopeId
      ? this.state.students.filter((s) => s.schoolId === schoolScopeId)
      : this.state.students;

    if (includePii && actor) {
      this.appendAudit({
        schoolId: schoolScopeId,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'STUDENTS_FULL_DATA_ACCESSED',
        category: 'STUDENTS',
        target: `${this.getSchoolName(schoolScopeId)} (${scoped.length} students)`,
        outcome: 'SUCCESS',
        details: `Loaded decrypted student records across LKG–Class 12 for ${actor.role}.`,
      });
      this.persist();
    }
    return scoped.map((s) => this.toStudentView(s, includePii));
  }

  public getStudentOwnerSchoolId(id: string): string | null {
    const found = this.state.students.find((s) => s.id === id);
    return found ? found.schoolId : null;
  }

  public getStudentById(
    id: string,
    schoolScopeId: string | null,
    includePii: boolean,
    actor?: PortalUser
  ): StudentView | null {
    const found = this.state.students.find((s) => s.id === id);
    if (!found) return null;
    if (schoolScopeId && found.schoolId !== schoolScopeId) return null;
    if (includePii && actor) {
      this.appendAudit({
        schoolId: found.schoolId,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'STUDENT_PII_DECRYPTED',
        category: 'STUDENTS',
        target: `${found.studentCode} (${found.fullName})`,
        outcome: 'SUCCESS',
        details: `Decrypted AES-256-GCM key v${found.piiEnvelope.keyVersion} guardian and medical PII.`,
      });
      this.persist();
    }
    return this.toStudentView(found, includePii);
  }

  private toStudentView(s: StoredStudent, includePii: boolean): StudentView {
    return {
      id: s.id,
      schoolId: s.schoolId,
      schoolName: this.getSchoolName(s.schoolId),
      studentCode: s.studentCode,
      fullName: s.fullName,
      gradeLevel: s.gradeLevel,
      stream: s.stream || 'General',
      section: s.section,
      enrollmentStatus: s.enrollmentStatus,
      attendanceRate: s.attendanceRate,
      gpa: s.gpa,
      tuitionStatus: s.tuitionStatus,
      enrolledDate: s.enrolledDate,
      advisorName: s.advisorName,
      piiEncrypted: true,
      keyVersion: s.piiEnvelope.keyVersion,
      cipherPreview: this.cryptoVault.formatCipherPreview(s.piiEnvelope),
      pii: includePii
        ? this.cryptoVault.decryptJson<StudentSensitivePii>(s.piiEnvelope)
        : undefined,
    };
  }

  public createStudent(
    input: {
      schoolId: string;
      fullName: string;
      gradeLevel: ClassLevel;
      stream: AcademicStream;
      section: string;
      enrollmentStatus: StudentView['enrollmentStatus'];
      attendanceRate: number;
      gpa: number;
      tuitionStatus: StudentView['tuitionStatus'];
      advisorName: string;
      pii: StudentSensitivePii;
    },
    actor: PortalUser
  ): StudentView {
    if (!this.getSchoolById(input.schoolId)) {
      throw new Error('Target school does not exist.');
    }
    const nextNum = 2601 + this.state.students.length;
    const record: StoredStudent = {
      id: `STU-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      schoolId: input.schoolId,
      studentCode: `STU-${nextNum}`,
      fullName: input.fullName.trim(),
      gradeLevel: input.gradeLevel,
      stream: input.stream,
      section: input.section.trim(),
      enrollmentStatus: input.enrollmentStatus,
      attendanceRate: Math.min(100, Math.max(0, Number(input.attendanceRate))),
      gpa: Math.min(4.0, Math.max(0, Number(input.gpa))),
      tuitionStatus: input.tuitionStatus,
      enrolledDate: new Date().toISOString().slice(0, 10),
      advisorName: input.advisorName.trim(),
      piiEnvelope: this.cryptoVault.encryptJson(input.pii, this.state.activeKeyVersion),
    };
    this.state.students.unshift(record);
    this.appendAudit({
      schoolId: record.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STUDENT_CREATED',
      category: 'STUDENTS',
      target: `${record.studentCode} (${record.fullName})`,
      outcome: 'SUCCESS',
      details: `Enrolled at ${this.getSchoolName(record.schoolId)} in ${record.gradeLevel} · ${record.stream} (${record.section}).`,
    });
    this.persist();
    return this.toStudentView(
      record,
      actor.role === 'SUPER_ADMIN' || this.hasPermission(actor.role, 'view_student_pii')
    );
  }

  public updateStudent(
    id: string,
    schoolScopeId: string | null,
    input: Partial<{
      schoolId: string;
      fullName: string;
      gradeLevel: ClassLevel;
      stream: AcademicStream;
      section: string;
      enrollmentStatus: StudentView['enrollmentStatus'];
      attendanceRate: number;
      gpa: number;
      tuitionStatus: StudentView['tuitionStatus'];
      advisorName: string;
      pii: StudentSensitivePii;
    }>,
    actor: PortalUser
  ): StudentView | null {
    const record = this.state.students.find((s) => s.id === id);
    if (!record) return null;
    if (schoolScopeId && record.schoolId !== schoolScopeId) return null;

    if (actor.role === 'SUPER_ADMIN' && input.schoolId && this.getSchoolById(input.schoolId)) {
      record.schoolId = input.schoolId;
    }
    if (typeof input.fullName === 'string' && input.fullName.trim()) {
      record.fullName = input.fullName.trim();
    }
    if (input.gradeLevel) record.gradeLevel = input.gradeLevel;
    if (input.stream) record.stream = input.stream;
    if (typeof input.section === 'string' && input.section.trim()) {
      record.section = input.section.trim();
    }
    if (input.enrollmentStatus) record.enrollmentStatus = input.enrollmentStatus;
    if (typeof input.attendanceRate === 'number' && !Number.isNaN(input.attendanceRate)) {
      record.attendanceRate = Math.min(100, Math.max(0, input.attendanceRate));
    }
    if (typeof input.gpa === 'number' && !Number.isNaN(input.gpa)) {
      record.gpa = Math.min(4.0, Math.max(0, input.gpa));
    }
    if (input.tuitionStatus) record.tuitionStatus = input.tuitionStatus;
    if (typeof input.advisorName === 'string' && input.advisorName.trim()) {
      record.advisorName = input.advisorName.trim();
    }
    if (
      input.pii &&
      (actor.role === 'SUPER_ADMIN' || this.hasPermission(actor.role, 'view_student_pii'))
    ) {
      record.piiEnvelope = this.cryptoVault.encryptJson(input.pii, this.state.activeKeyVersion);
    }

    this.appendAudit({
      schoolId: record.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STUDENT_UPDATED',
      category: 'STUDENTS',
      target: `${record.studentCode} (${record.fullName})`,
      outcome: 'SUCCESS',
      details: `Updated student record (${record.gradeLevel} · ${record.stream}, ${record.enrollmentStatus}).`,
    });
    this.persist();
    return this.toStudentView(
      record,
      actor.role === 'SUPER_ADMIN' || this.hasPermission(actor.role, 'view_student_pii')
    );
  }

  public deleteStudent(id: string, schoolScopeId: string | null, actor: PortalUser): boolean {
    const idx = this.state.students.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    if (schoolScopeId && this.state.students[idx].schoolId !== schoolScopeId) return false;
    const [removed] = this.state.students.splice(idx, 1);
    this.appendAudit({
      schoolId: removed.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STUDENT_ARCHIVED',
      category: 'STUDENTS',
      target: `${removed.studentCode} (${removed.fullName})`,
      outcome: 'WARNING',
      details: `Removed student profile from ${this.getSchoolName(removed.schoolId)}.`,
    });
    this.persist();
    return true;
  }

  // --- Staff & Teachers (Tenant-Scoped) ---
  public listStaff(schoolScopeId: string | null, includeSensitive: boolean): StaffView[] {
    const scoped = schoolScopeId
      ? this.state.staff.filter((st) => st.schoolId === schoolScopeId)
      : this.state.staff;
    return scoped.map((st) => this.toStaffView(st, includeSensitive));
  }

  public getStaffOwnerSchoolId(id: string): string | null {
    const found = this.state.staff.find((s) => s.id === id);
    return found ? found.schoolId : null;
  }

  private toStaffView(st: StoredStaff, includeSensitive: boolean): StaffView {
    return {
      id: st.id,
      schoolId: st.schoolId,
      schoolName: this.getSchoolName(st.schoolId),
      employeeCode: st.employeeCode,
      fullName: st.fullName,
      email: st.email,
      title: st.title,
      department: st.department,
      employmentType: st.employmentType,
      status: st.status,
      hireDate: st.hireDate,
      classesAssigned: st.classesAssigned,
      clearanceLevel: st.clearanceLevel,
      sensitiveEncrypted: true,
      keyVersion: st.sensitiveEnvelope.keyVersion,
      cipherPreview: this.cryptoVault.formatCipherPreview(st.sensitiveEnvelope),
      sensitive: includeSensitive
        ? this.cryptoVault.decryptJson<StaffSensitiveData>(st.sensitiveEnvelope)
        : undefined,
    };
  }

  public createStaff(
    input: {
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
    },
    actor: PortalUser
  ): StaffView {
    if (!this.getSchoolById(input.schoolId)) {
      throw new Error('Target school does not exist.');
    }
    const nextNum = 1041 + this.state.staff.length;
    const record: StoredStaff = {
      id: `STF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      schoolId: input.schoolId,
      employeeCode: `STF-${nextNum}`,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      title: input.title.trim(),
      department: input.department,
      employmentType: input.employmentType,
      status: input.status,
      hireDate: new Date().toISOString().slice(0, 10),
      classesAssigned: Math.max(0, Math.floor(Number(input.classesAssigned) || 0)),
      clearanceLevel: input.clearanceLevel,
      sensitiveEnvelope: this.cryptoVault.encryptJson(
        input.sensitive,
        this.state.activeKeyVersion
      ),
    };
    this.state.staff.unshift(record);
    this.appendAudit({
      schoolId: record.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STAFF_CREATED',
      category: 'STAFF',
      target: `${record.employeeCode} (${record.fullName})`,
      outcome: 'SUCCESS',
      details: `Added to ${this.getSchoolName(record.schoolId)} · ${record.department} (${record.title}).`,
    });
    this.persist();
    return this.toStaffView(
      record,
      actor.role === 'SUPER_ADMIN' || this.hasPermission(actor.role, 'view_staff_compensation')
    );
  }

  public updateStaff(
    id: string,
    schoolScopeId: string | null,
    input: Partial<{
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
    }>,
    actor: PortalUser
  ): StaffView | null {
    const record = this.state.staff.find((s) => s.id === id);
    if (!record) return null;
    if (schoolScopeId && record.schoolId !== schoolScopeId) return null;

    if (actor.role === 'SUPER_ADMIN' && input.schoolId && this.getSchoolById(input.schoolId)) {
      record.schoolId = input.schoolId;
    }
    if (typeof input.fullName === 'string' && input.fullName.trim()) {
      record.fullName = input.fullName.trim();
    }
    if (typeof input.email === 'string' && input.email.trim()) {
      record.email = input.email.trim().toLowerCase();
    }
    if (typeof input.title === 'string' && input.title.trim()) {
      record.title = input.title.trim();
    }
    if (input.department) record.department = input.department;
    if (input.employmentType) record.employmentType = input.employmentType;
    if (input.status) record.status = input.status;
    if (typeof input.classesAssigned === 'number' && !Number.isNaN(input.classesAssigned)) {
      record.classesAssigned = Math.max(0, Math.floor(input.classesAssigned));
    }
    if (input.clearanceLevel) record.clearanceLevel = input.clearanceLevel;
    if (
      input.sensitive &&
      (actor.role === 'SUPER_ADMIN' || this.hasPermission(actor.role, 'view_staff_compensation'))
    ) {
      record.sensitiveEnvelope = this.cryptoVault.encryptJson(
        input.sensitive,
        this.state.activeKeyVersion
      );
    }

    this.appendAudit({
      schoolId: record.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STAFF_UPDATED',
      category: 'STAFF',
      target: `${record.employeeCode} (${record.fullName})`,
      outcome: 'SUCCESS',
      details: `Updated teacher/staff profile at ${this.getSchoolName(record.schoolId)}.`,
    });
    this.persist();
    return this.toStaffView(
      record,
      actor.role === 'SUPER_ADMIN' || this.hasPermission(actor.role, 'view_staff_compensation')
    );
  }

  public deleteStaff(id: string, schoolScopeId: string | null, actor: PortalUser): boolean {
    const idx = this.state.staff.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    if (schoolScopeId && this.state.staff[idx].schoolId !== schoolScopeId) return false;
    const [removed] = this.state.staff.splice(idx, 1);
    this.appendAudit({
      schoolId: removed.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STAFF_REMOVED',
      category: 'STAFF',
      target: `${removed.employeeCode} (${removed.fullName})`,
      outcome: 'WARNING',
      details: `Removed teacher/staff member from ${this.getSchoolName(removed.schoolId)}.`,
    });
    this.persist();
    return true;
  }

  // --- Super Admin Governance: Users & RBAC ---
  public listUsers(): PortalUser[] {
    return this.state.users.map((u) => this.toPublicUser(u));
  }

  public createUser(
    input: {
      name: string;
      email: string;
      password: string;
      role: Role;
      schoolId: string | null;
      department: string;
    },
    actor: PortalUser
  ): PortalUser {
    const normalized = input.email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('A portal account with this email already exists.');
    }

    const assignedSchoolId = input.role === 'SUPER_ADMIN' ? null : input.schoolId;
    if (input.role !== 'SUPER_ADMIN') {
      if (!assignedSchoolId || !this.getSchoolById(assignedSchoolId)) {
        throw new Error('Assign a valid school for non-Super-Admin accounts.');
      }
    }

    const now = new Date().toISOString();
    const user: StoredUser = {
      id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name: input.name.trim(),
      email: normalized,
      role: input.role,
      schoolId: assignedSchoolId,
      department: input.department.trim() || 'Administration',
      status: 'active',
      createdAt: now,
      lastLoginAt: null,
      passwordHash: this.cryptoVault.hashPassword(input.password),
    };
    this.state.users.push(user);
    this.appendAudit({
      schoolId: assignedSchoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'USER_PROVISIONED',
      category: 'RBAC',
      target: `${user.email} (${user.role})`,
      outcome: 'SUCCESS',
      details: `Provisioned ${user.role} for ${this.getSchoolName(assignedSchoolId)}.`,
    });
    this.persist();
    return this.toPublicUser(user);
  }

  public updateUser(
    id: string,
    input: {
      role?: Role;
      schoolId?: string | null;
      status?: 'active' | 'suspended';
      department?: string;
    },
    actor: PortalUser
  ): PortalUser | null {
    const user = this.state.users.find((u) => u.id === id);
    if (!user) return null;

    const activeSuperAdmins = this.state.users.filter(
      (u) => u.role === 'SUPER_ADMIN' && u.status === 'active'
    );
    if (
      user.role === 'SUPER_ADMIN' &&
      activeSuperAdmins.length <= 1 &&
      (input.status === 'suspended' || (input.role && input.role !== 'SUPER_ADMIN'))
    ) {
      throw new Error('Cannot demote or suspend the last active Super Admin.');
    }

    if (input.role) user.role = input.role;
    if (user.role === 'SUPER_ADMIN') {
      user.schoolId = null;
    } else if (input.schoolId !== undefined) {
      if (!input.schoolId || !this.getSchoolById(input.schoolId)) {
        throw new Error('Select a valid school for this account.');
      }
      user.schoolId = input.schoolId;
    } else if (!user.schoolId && this.state.schools.length > 0) {
      user.schoolId = this.state.schools[0].id;
    }

    if (input.status) {
      user.status = input.status;
      if (input.status === 'suspended') {
        this.revokeAllUserSessions(user.id);
      }
    }
    if (typeof input.department === 'string' && input.department.trim()) {
      user.department = input.department.trim();
    }

    this.appendAudit({
      schoolId: user.schoolId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'USER_UPDATED',
      category: 'RBAC',
      target: user.email,
      outcome: 'SUCCESS',
      details: `Role: ${user.role}, School: ${this.getSchoolName(user.schoolId)}, Status: ${user.status}.`,
    });
    this.persist();
    return this.toPublicUser(user);
  }

  public getRolePolicy(): RolePolicyMatrix {
    return structuredClone(this.state.rolePolicy);
  }

  public updateRolePolicy(
    role: Role,
    permissions: Permission[],
    actor: PortalUser
  ): RolePolicyMatrix {
    if (role === 'SUPER_ADMIN') {
      throw new Error('Super Admin baseline governance permissions cannot be revoked.');
    }
    const deduped = Array.from(new Set(permissions));
    this.state.rolePolicy[role] = deduped;
    this.appendAudit({
      schoolId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'RBAC_POLICY_UPDATED',
      category: 'RBAC',
      target: role,
      outcome: 'SUCCESS',
      details: `Updated ${role} permission matrix (${deduped.length} active grants).`,
    });
    this.persist();
    return this.getRolePolicy();
  }

  // --- Super Admin Governance: Encryption Vault & Key Rotation ---
  public getEncryptionStatus(): EncryptionVaultStatus {
    return {
      algorithm: 'AES-256-GCM',
      keyDerivation: 'HKDF-SHA256 / scrypt-KDF',
      keySource: this.cryptoVault.keySource,
      activeKeyVersion: this.state.activeKeyVersion,
      keyFingerprint: this.cryptoVault.getKeyFingerprint(this.state.activeKeyVersion),
      lastRotatedAt: this.state.lastRotatedAt,
      totalEncryptedRecords: this.state.students.length + this.state.staff.length,
      encryptedStudentCount: this.state.students.length,
      encryptedStaffCount: this.state.staff.length,
      encryptedBackupCount: this.state.backups.length,
      rotationHistory: [...this.state.rotationHistory],
    };
  }

  public rotateEncryptionKeys(actor: PortalUser): EncryptionVaultStatus {
    const nextVersion = this.state.activeKeyVersion + 1;
    let reEncrypted = 0;

    for (const student of this.state.students) {
      const decrypted = this.cryptoVault.decryptJson<StudentSensitivePii>(student.piiEnvelope);
      student.piiEnvelope = this.cryptoVault.encryptJson(decrypted, nextVersion);
      reEncrypted++;
    }

    for (const member of this.state.staff) {
      const decrypted = this.cryptoVault.decryptJson<StaffSensitiveData>(
        member.sensitiveEnvelope
      );
      member.sensitiveEnvelope = this.cryptoVault.encryptJson(decrypted, nextVersion);
      reEncrypted++;
    }

    const now = new Date().toISOString();
    const fingerprint = this.cryptoVault.getKeyFingerprint(nextVersion);
    this.state.activeKeyVersion = nextVersion;
    this.state.lastRotatedAt = now;
    this.state.rotationHistory.unshift({
      version: nextVersion,
      rotatedAt: now,
      rotatedBy: actor.name,
      recordsReEncrypted: reEncrypted,
      fingerprint,
    });

    this.appendAudit({
      schoolId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'ENCRYPTION_KEY_ROTATED',
      category: 'ENCRYPTION',
      target: `Key Version v${nextVersion}`,
      outcome: 'SUCCESS',
      details: `Rotated master DEK to v${nextVersion} (${fingerprint}) and re-encrypted ${reEncrypted} records across all schools.`,
    });

    this.persist();
    return this.getEncryptionStatus();
  }

  // --- Super Admin Governance: Daily Automated Backups & Restore ---
  public getBackupsOverview() {
    return {
      schedule: { ...this.state.backupSchedule },
      backups: [...this.state.backups],
    };
  }

  public updateBackupSchedule(
    input: {
      enabled?: boolean;
      utcHour?: number;
      utcMinute?: number;
      retentionDays?: 7 | 14 | 30 | 90;
    },
    actor: PortalUser
  ): BackupScheduleConfig {
    if (typeof input.enabled === 'boolean') {
      this.state.backupSchedule.enabled = input.enabled;
    }
    if (typeof input.utcHour === 'number' && input.utcHour >= 0 && input.utcHour <= 23) {
      this.state.backupSchedule.utcHour = Math.floor(input.utcHour);
    }
    if (typeof input.utcMinute === 'number' && input.utcMinute >= 0 && input.utcMinute <= 59) {
      this.state.backupSchedule.utcMinute = Math.floor(input.utcMinute);
    }
    if (input.retentionDays && [7, 14, 30, 90].includes(input.retentionDays)) {
      this.state.backupSchedule.retentionDays = input.retentionDays;
    }

    this.state.backupSchedule.nextScheduledRunAt = computeNextScheduledRun(
      this.state.backupSchedule.utcHour,
      this.state.backupSchedule.utcMinute
    );

    this.appendAudit({
      schoolId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'BACKUP_SCHEDULE_UPDATED',
      category: 'BACKUP',
      target: 'Daily Backup Policy',
      outcome: 'SUCCESS',
      details: `Daily backup ${this.state.backupSchedule.enabled ? 'enabled' : 'paused'} at ${String(this.state.backupSchedule.utcHour).padStart(2, '0')}:${String(this.state.backupSchedule.utcMinute).padStart(2, '0')} UTC (${this.state.backupSchedule.retentionDays}-day retention).`,
    });
    this.persist();
    return { ...this.state.backupSchedule };
  }

  public createBackup(
    type: 'automated_daily' | 'manual' | 'pre_restore',
    actor: { id: string; name: string; role: Role | 'SYSTEM' }
  ): BackupSnapshot {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const now = new Date();
    const iso = now.toISOString();
    const backupId = `BKP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const safeStamp = iso.replace(/[:.]/g, '-');
    const filename = `backup-${safeStamp}-${backupId.toLowerCase()}.svbak`;
    const filePath = this.resolveSafeBackupPath(filename);

    const payloadToBackup = {
      exportedAt: iso,
      activeKeyVersion: this.state.activeKeyVersion,
      schools: this.state.schools,
      rolePolicy: this.state.rolePolicy,
      students: this.state.students,
      staff: this.state.staff,
    };

    const envelope = this.cryptoVault.encryptJson(
      payloadToBackup,
      this.state.activeKeyVersion
    );
    const checksum = this.cryptoVault.computeSha256(JSON.stringify(envelope));

    const archive: EncryptedBackupArchive = {
      format: 'SCHOLAVAULT_ENCRYPTED_BACKUP_V1',
      backupId,
      createdAt: iso,
      createdBy: actor.name,
      type,
      keyVersion: this.state.activeKeyVersion,
      sha256Checksum: checksum,
      envelope,
    };

    const serialized = JSON.stringify(archive, null, 2);
    fs.writeFileSync(filePath, serialized, { mode: 0o600 });

    const snapshot: BackupSnapshot = {
      id: backupId,
      filename,
      type,
      createdAt: iso,
      createdBy: actor.name,
      sizeBytes: Buffer.byteLength(serialized, 'utf8'),
      cipher: 'AES-256-GCM',
      keyVersion: this.state.activeKeyVersion,
      sha256Checksum: checksum,
      recordCounts: {
        schools: this.state.schools.length,
        students: this.state.students.length,
        staff: this.state.staff.length,
        users: this.state.users.length,
        auditLogs: this.state.auditLogs.length,
      },
      status: 'verified',
      lastVerifiedAt: iso,
    };

    this.state.backups.unshift(snapshot);
    if (type === 'automated_daily') {
      this.state.backupSchedule.lastAutomatedRunAt = iso;
      this.state.backupSchedule.nextScheduledRunAt = computeNextScheduledRun(
        this.state.backupSchedule.utcHour,
        this.state.backupSchedule.utcMinute
      );
    }

    this.pruneExpiredBackups();

    this.appendAudit({
      schoolId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: type === 'automated_daily' ? 'BACKUP_DAILY_AUTOMATED' : 'BACKUP_CREATED',
      category: 'BACKUP',
      target: filename,
      outcome: 'SUCCESS',
      details: `Encrypted multi-school snapshot (${this.state.schools.length} schools, ${snapshot.sizeBytes} bytes, SHA-256 ${checksum.slice(0, 12)}…) verified.`,
    });

    this.persist();
    return snapshot;
  }

  private pruneExpiredBackups(): void {
    const retentionMs = this.state.backupSchedule.retentionDays * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - retentionMs;
    const kept: BackupSnapshot[] = [];

    for (const bkp of this.state.backups) {
      const age = new Date(bkp.createdAt).getTime();
      if (age < cutoff && kept.length >= 3) {
        try {
          const p = this.resolveSafeBackupPath(bkp.filename);
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } catch {
          // Ignore missing files
        }
      } else {
        kept.push(bkp);
      }
    }
    this.state.backups = kept.slice(0, 60);
  }

  public verifyBackup(
    backupId: string,
    actor: PortalUser
  ): { valid: boolean; snapshot: BackupSnapshot } {
    const snapshot = this.state.backups.find((b) => b.id === backupId);
    if (!snapshot) {
      throw new Error('Backup snapshot not found.');
    }
    const filePath = this.resolveSafeBackupPath(snapshot.filename);
    if (!fs.existsSync(filePath)) {
      snapshot.status = 'failed';
      this.persist();
      throw new Error('Backup archive file is missing on disk.');
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const archive = JSON.parse(raw) as EncryptedBackupArchive;
    const computed = this.cryptoVault.computeSha256(JSON.stringify(archive.envelope));
    if (computed !== snapshot.sha256Checksum || computed !== archive.sha256Checksum) {
      snapshot.status = 'failed';
      this.persist();
      throw new Error('SHA-256 integrity mismatch detected.');
    }

    this.cryptoVault.decryptJson(archive.envelope);
    snapshot.status = 'verified';
    snapshot.lastVerifiedAt = new Date().toISOString();

    this.appendAudit({
      schoolId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'BACKUP_VERIFIED',
      category: 'BACKUP',
      target: snapshot.filename,
      outcome: 'SUCCESS',
      details: `Verified SHA-256 digest and AES-256-GCM authentication tag for ${snapshot.id}.`,
    });
    this.persist();
    return { valid: true, snapshot };
  }

  public readBackupArchive(backupId: string): { filename: string; content: string } {
    const snapshot = this.state.backups.find((b) => b.id === backupId);
    if (!snapshot) {
      throw new Error('Backup snapshot not found.');
    }
    const filePath = this.resolveSafeBackupPath(snapshot.filename);
    if (!fs.existsSync(filePath)) {
      throw new Error('Backup archive file not found on disk.');
    }
    return {
      filename: snapshot.filename,
      content: fs.readFileSync(filePath, 'utf8'),
    };
  }

  public restoreBackup(
    backupId: string,
    actor: PortalUser
  ): { restoredCounts: BackupSnapshot['recordCounts'] } {
    const snapshot = this.state.backups.find((b) => b.id === backupId);
    if (!snapshot) {
      throw new Error('Backup snapshot not found.');
    }
    const filePath = this.resolveSafeBackupPath(snapshot.filename);
    if (!fs.existsSync(filePath)) {
      throw new Error('Backup archive file not found on disk.');
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const archive = JSON.parse(raw) as EncryptedBackupArchive;
    const computed = this.cryptoVault.computeSha256(JSON.stringify(archive.envelope));
    if (computed !== snapshot.sha256Checksum) {
      throw new Error('Restore aborted: SHA-256 integrity verification failed.');
    }

    const restored = this.cryptoVault.decryptJson<{
      schools?: SchoolRecord[];
      rolePolicy: RolePolicyMatrix;
      students: StoredStudent[];
      staff: StoredStaff[];
    }>(archive.envelope);

    this.createBackup('pre_restore', {
      id: actor.id,
      name: actor.name,
      role: actor.role,
    });

    if (Array.isArray(restored.schools) && restored.schools.length > 0) {
      this.state.schools = restored.schools;
    }
    this.state.rolePolicy = restored.rolePolicy;
    this.state.students = restored.students;
    this.state.staff = restored.staff;

    this.appendAudit({
      schoolId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'BACKUP_RESTORED',
      category: 'BACKUP',
      target: snapshot.filename,
      outcome: 'WARNING',
      details: `Restored ${this.state.schools.length} schools, ${restored.students.length} students, ${restored.staff.length} staff from ${snapshot.id}.`,
    });
    this.persist();

    return {
      restoredCounts: {
        schools: this.state.schools.length,
        students: this.state.students.length,
        staff: this.state.staff.length,
        users: this.state.users.length,
        auditLogs: this.state.auditLogs.length,
      },
    };
  }

  private startDailyBackupScheduler(): void {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => {
      if (!this.isInitialized() || !this.state.backupSchedule.enabled) return;
      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const lastRunKey = this.state.backupSchedule.lastAutomatedRunAt?.slice(0, 10) || '';
      const scheduledMinuteOfDay =
        this.state.backupSchedule.utcHour * 60 + this.state.backupSchedule.utcMinute;
      const currentMinuteOfDay = now.getUTCHours() * 60 + now.getUTCMinutes();

      if (lastRunKey !== todayKey && currentMinuteOfDay >= scheduledMinuteOfDay) {
        try {
          this.createBackup('automated_daily', {
            id: 'SYSTEM',
            name: 'Automated Daily Scheduler',
            role: 'SYSTEM',
          });
        } catch {
          // Retry on next tick
        }
      }
    }, 60_000);
    this.schedulerTimer.unref?.();
  }

  // --- Audit Logs (Tenant-Scoped) ---
  public listAuditLogs(
    schoolScopeId: string | null,
    category?: string,
    search?: string
  ): AuditLogEntry[] {
    let logs = schoolScopeId
      ? this.state.auditLogs.filter((l) => l.schoolId === schoolScopeId)
      : this.state.auditLogs;

    if (category && category !== 'ALL') {
      logs = logs.filter((l) => l.category === category);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      logs = logs.filter(
        (l) =>
          l.actorName.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.target.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q) ||
          l.schoolName.toLowerCase().includes(q)
      );
    }
    return logs.slice(0, 150);
  }

  // --- Analytics (Multi-School or Single-School Scoped) ---
  public getAnalyticsSummary(
    schoolScopeId: string | null,
    includeSchoolBreakdown: boolean
  ): AnalyticsSummary {
    const students = schoolScopeId
      ? this.state.students.filter((s) => s.schoolId === schoolScopeId)
      : this.state.students;
    const staff = schoolScopeId
      ? this.state.staff.filter((s) => s.schoolId === schoolScopeId)
      : this.state.staff;
    const scopedAudit = schoolScopeId
      ? this.state.auditLogs.filter((l) => l.schoolId === schoolScopeId)
      : this.state.auditLogs;

    const activeStudents = students.filter((s) => s.enrollmentStatus === 'Active');
    const activeStaff = staff.filter((s) => s.status === 'Active');

    const avgAttendance =
      students.length > 0
        ? Number(
            (students.reduce((acc, s) => acc + s.attendanceRate, 0) / students.length).toFixed(1)
          )
        : 0;

    const avgGpa =
      students.length > 0
        ? Number((students.reduce((acc, s) => acc + s.gpa, 0) / students.length).toFixed(2))
        : 0;

    const honorRollCount = students.filter((s) => s.gpa >= 3.7).length;
    const honorRollRate =
      students.length > 0 ? Math.round((honorRollCount / students.length) * 100) : 0;

    const paidOrScholarship = students.filter(
      (s) => s.tuitionStatus === 'Paid' || s.tuitionStatus === 'Scholarship'
    ).length;
    const tuitionCollectedRate =
      students.length > 0 ? Math.round((paidOrScholarship / students.length) * 100) : 0;

    const teachingStaff = activeStaff.filter((s) => s.classesAssigned > 0).length || 1;
    const studentFacultyRatio = Number((activeStudents.length / teachingStaff).toFixed(1));

    const baseEnrollment = Math.max(students.length, 1);
    const monthlyTrends = [
      { month: 'Jul', enrollment: Math.max(1, Math.round(baseEnrollment * 0.84)), attendance: Math.max(85, Number((avgAttendance - 1.8).toFixed(1))), targetAttendance: 95 },
      { month: 'Aug', enrollment: Math.max(1, Math.round(baseEnrollment * 0.91)), attendance: Math.max(86, Number((avgAttendance - 1.1).toFixed(1))), targetAttendance: 95 },
      { month: 'Sep', enrollment: Math.max(1, Math.round(baseEnrollment * 0.96)), attendance: Math.min(99.5, Number((avgAttendance + 0.6).toFixed(1))), targetAttendance: 95 },
      { month: 'Oct', enrollment: Math.max(1, Math.round(baseEnrollment * 0.98)), attendance: Math.min(99.5, Number((avgAttendance + 0.2).toFixed(1))), targetAttendance: 95 },
      { month: 'Nov', enrollment: Math.max(1, Math.round(baseEnrollment * 0.99)), attendance: Math.max(85, Number((avgAttendance - 0.4).toFixed(1))), targetAttendance: 95 },
      { month: 'Dec', enrollment: baseEnrollment, attendance: avgAttendance, targetAttendance: 95 },
    ];

    const departments: StaffView['department'][] = [
      'STEM',
      'Humanities',
      'Arts',
      'Athletics',
      'Administration',
    ];
    const currentYear = new Date().getUTCFullYear();
    const departmentStats = departments.map((dept) => {
      const members = staff.filter((s) => s.department === dept);
      const classesCount = members.reduce((acc, m) => acc + m.classesAssigned, 0);
      const avgTenureYears =
        members.length > 0
          ? Number(
              (
                members.reduce((acc, m) => {
                  const y = Number(m.hireDate.slice(0, 4)) || currentYear;
                  return acc + Math.max(0.5, currentYear - y);
                }, 0) / members.length
              ).toFixed(1)
            )
          : 0;
      return {
        department: dept,
        staffCount: members.length,
        classesCount,
        avgTenureYears,
      };
    });

    const gradeDistribution = CLASS_LEVELS.map((grade) => {
      const cohort = students.filter((s) => s.gradeLevel === grade);
      return {
        grade,
        students: cohort.length,
        avgGpa:
          cohort.length > 0
            ? Number((cohort.reduce((a, b) => a + b.gpa, 0) / cohort.length).toFixed(2))
            : 0,
        avgAttendance:
          cohort.length > 0
            ? Number(
                (cohort.reduce((a, b) => a + b.attendanceRate, 0) / cohort.length).toFixed(1)
              )
            : 0,
      };
    }).filter((row) => row.students > 0);

    const streamDistribution = ACADEMIC_STREAMS.map((stream) => {
      const cohort = students.filter((s) => (s.stream || 'General') === stream);
      return {
        stream,
        students: cohort.length,
        avgGpa:
          cohort.length > 0
            ? Number((cohort.reduce((a, b) => a + b.gpa, 0) / cohort.length).toFixed(2))
            : 0,
        avgAttendance:
          cohort.length > 0
            ? Number(
                (cohort.reduce((a, b) => a + b.attendanceRate, 0) / cohort.length).toFixed(1)
              )
            : 0,
      };
    });

    const schoolBreakdown = includeSchoolBreakdown
      ? this.state.schools.map((sch) => {
          const sCohort = this.state.students.filter((st) => st.schoolId === sch.id);
          const fCohort = this.state.staff.filter((sf) => sf.schoolId === sch.id);
          const paid = sCohort.filter(
            (st) => st.tuitionStatus === 'Paid' || st.tuitionStatus === 'Scholarship'
          ).length;
          return {
            schoolId: sch.id,
            schoolCode: sch.schoolCode,
            schoolName: sch.name,
            board: sch.board,
            city: sch.city,
            status: sch.status,
            students: sCohort.length,
            staff: fCohort.length,
            avgAttendance:
              sCohort.length > 0
                ? Number(
                    (
                      sCohort.reduce((a, b) => a + b.attendanceRate, 0) / sCohort.length
                    ).toFixed(1)
                  )
                : 0,
            avgGpa:
              sCohort.length > 0
                ? Number((sCohort.reduce((a, b) => a + b.gpa, 0) / sCohort.length).toFixed(2))
                : 0,
            tuitionCollectedRate:
              sCohort.length > 0 ? Math.round((paid / sCohort.length) * 100) : 0,
          };
        })
      : [];

    const tuitionBreakdown = (['Paid', 'Scholarship', 'Pending'] as const).map((status) => ({
      status,
      count: students.filter((s) => s.tuitionStatus === status).length,
    }));

    const recentDeniedAttempts = scopedAudit.filter((l) => l.outcome === 'DENIED').length;

    return {
      scopeLabel: schoolScopeId
        ? this.getSchoolName(schoolScopeId)
        : `All Schools (${this.state.schools.length})`,
      schoolCount: schoolScopeId ? 1 : this.state.schools.length,
      kpis: {
        totalStudents: students.length,
        activeStudents: activeStudents.length,
        totalStaff: staff.length,
        activeStaff: activeStaff.length,
        avgAttendance,
        avgGpa,
        honorRollRate,
        tuitionCollectedRate,
        studentFacultyRatio,
      },
      monthlyTrends,
      departmentStats,
      gradeDistribution,
      streamDistribution,
      schoolBreakdown,
      tuitionBreakdown,
      securityPosture: {
        encryptedRecords: students.length + staff.length,
        activeKeyVersion: this.state.activeKeyVersion,
        backupCount: this.state.backups.length,
        lastBackupAt: this.state.backups[0]?.createdAt || null,
        dailyBackupEnabled: this.state.backupSchedule.enabled,
        recentDeniedAttempts,
        auditEventCount: scopedAudit.length,
      },
    };
  }
}
