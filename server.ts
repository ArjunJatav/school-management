import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  ACADEMIC_STREAMS,
  CLASS_LEVELS,
  type AcademicStream,
  type ClassLevel,
  type Permission,
  type PortalUser,
  type Role,
  type SchoolBoard,
  type StaffView,
  type StudentView,
} from './src/shared/types.ts';
import { VaultStore } from './server/vaultStore.ts';

interface AuthedRequest extends Request {
  auth?: {
    user: PortalUser;
    sid: string;
    permissions: Permission[];
  };
}

const VALID_ROLES: Role[] = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'DEPARTMENT_HEAD', 'AUDITOR'];
const VALID_PERMISSIONS: Permission[] = [
  'view_analytics',
  'manage_students',
  'view_student_pii',
  'manage_staff',
  'view_staff_compensation',
  'export_reports',
  'manage_schools',
  'manage_rbac',
  'manage_users',
  'manage_encryption',
  'manage_backups',
  'view_audit_logs',
];
const VALID_BOARDS: SchoolBoard[] = ['CBSE', 'ICSE', 'IB', 'State Board'];
const VALID_GRADES: readonly ClassLevel[] = CLASS_LEVELS;
const VALID_STREAMS: readonly AcademicStream[] = ACADEMIC_STREAMS;
const VALID_ENROLLMENT_STATUS: StudentView['enrollmentStatus'][] = [
  'Active',
  'Probation',
  'On Leave',
  'Graduated',
];
const VALID_TUITION: StudentView['tuitionStatus'][] = ['Paid', 'Pending', 'Scholarship'];
const VALID_DEPARTMENTS: StaffView['department'][] = [
  'STEM',
  'Humanities',
  'Arts',
  'Athletics',
  'Administration',
];
const VALID_EMPLOYMENT: StaffView['employmentType'][] = ['Full-Time', 'Part-Time', 'Contract'];
const VALID_STAFF_STATUS: StaffView['status'][] = ['Active', 'On Leave', 'Inactive'];
const VALID_CLEARANCE: StaffView['clearanceLevel'][] = ['Standard', 'Elevated', 'Executive'];

function asCleanString(val: unknown, maxLen = 160): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

/**
 * Resolves the authoritative tenant school scope strictly from verified server auth.
 * - SUPER_ADMIN: may view ALL schools (null) or filter by an explicit requestedSchoolId.
 * - SCHOOL_ADMIN / DEPARTMENT_HEAD / AUDITOR: ALWAYS locked to their assigned user.schoolId.
 */
function resolveReadScope(req: AuthedRequest): string | null {
  const user = req.auth!.user;
  if (user.role === 'SUPER_ADMIN') {
    const requested = typeof req.query.schoolId === 'string' ? req.query.schoolId.trim() : '';
    return requested || null;
  }
  return user.schoolId;
}

function resolveWriteSchoolId(req: AuthedRequest, fallbackSchoolId?: string): string | null {
  const user = req.auth!.user;
  if (user.role === 'SUPER_ADMIN') {
    const requested = asCleanString(req.body?.schoolId, 64);
    return requested || fallbackSchoolId || null;
  }
  return user.schoolId;
}

async function startServer() {
  const app = express();
  const store = new VaultStore();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const verified = store.verifyBearerToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    if (verified.user.role !== 'SUPER_ADMIN' && !verified.user.schoolId) {
      res.status(403).json({ error: 'Account is not assigned to an active school.' });
      return;
    }
    req.auth = verified;
    next();
  };

  const requirePermission = (permission: Permission) => {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (
        req.auth.user.role !== 'SUPER_ADMIN' &&
        !req.auth.permissions.includes(permission)
      ) {
        store.appendAudit({
          schoolId: req.auth.user.schoolId,
          actorId: req.auth.user.id,
          actorName: req.auth.user.name,
          actorRole: req.auth.user.role,
          action: 'ACCESS_DENIED',
          category: 'SECURITY',
          target: `${req.method} ${req.path}`,
          outcome: 'DENIED',
          details: `Missing required RBAC grant: ${permission}.`,
        });
        res.status(403).json({
          error: `Access restricted. Your role (${req.auth.user.role}) lacks the "${permission}" permission.`,
        });
        return;
      }
      next();
    };
  };

  // --- Auth & First-Run Vault Bootstrap Routes ---
  app.get('/api/auth/bootstrap', (_req, res) => {
    res.json(store.getBootstrapStatus());
  });

  app.post('/api/auth/setup', (req, res) => {
    try {
      const name = asCleanString(req.body?.name, 100);
      const email = asCleanString(req.body?.email, 120);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const provisionSampleSchoolAdmin = Boolean(req.body?.provisionSampleSchoolAdmin);
      const seedInstitutionalRecords = req.body?.seedInstitutionalRecords !== false;

      if (!name || !email || !email.includes('@')) {
        res.status(400).json({ error: 'Provide a valid Super Admin name and institutional email.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Master password must be at least 8 characters.' });
        return;
      }

      const session = store.claimInitialSuperAdmin({
        name,
        email,
        password,
        provisionSampleSchoolAdmin,
        seedInstitutionalRecords,
      });
      res.status(201).json(session);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Setup failed.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const email = asCleanString(req.body?.email, 120);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const session = store.authenticate(email, password);
      if (!session) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      res.json(session);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Sign-in blocked.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      user: req.auth!.user,
      permissions: req.auth!.permissions,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    store.revokeSession(req.auth!.sid, req.auth!.user);
    res.json({ ok: true });
  });

  // --- Schools Management ---
  app.get('/api/schools', requireAuth, (req: AuthedRequest, res) => {
    const scopeId = req.auth!.user.role === 'SUPER_ADMIN' ? null : req.auth!.user.schoolId;
    res.json({ schools: store.listSchools(scopeId) });
  });

  app.post('/api/schools', requireAuth, requirePermission('manage_schools'), (req: AuthedRequest, res) => {
    try {
      const name = asCleanString(req.body?.name, 140);
      const board = req.body?.board as SchoolBoard;
      const city = asCleanString(req.body?.city, 80);
      const principalName = asCleanString(req.body?.principalName, 100);
      const contactEmail = asCleanString(req.body?.contactEmail, 120);

      if (!name || !VALID_BOARDS.includes(board) || !city || !principalName || !contactEmail.includes('@')) {
        res.status(400).json({ error: 'Provide valid school name, board, city, principal, and email.' });
        return;
      }

      let provisionAdmin: { name: string; email: string; password: string } | undefined;
      if (req.body?.provisionAdmin && typeof req.body.provisionAdmin === 'object') {
        const aName = asCleanString(req.body.provisionAdmin.name, 100);
        const aEmail = asCleanString(req.body.provisionAdmin.email, 120);
        const aPass =
          typeof req.body.provisionAdmin.password === 'string'
            ? req.body.provisionAdmin.password
            : '';
        if (!aName || !aEmail.includes('@') || aPass.length < 8) {
          res.status(400).json({
            error: 'School Admin account requires a valid name, email, and 8+ character password.',
          });
          return;
        }
        provisionAdmin = { name: aName, email: aEmail, password: aPass };
      }

      const result = store.createSchool(
        { name, board, city, principalName, contactEmail, provisionAdmin },
        req.auth!.user
      );
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to onboard school.' });
    }
  });

  app.patch('/api/schools/:id', requireAuth, requirePermission('manage_schools'), (req: AuthedRequest, res) => {
    const id = asCleanString(req.params.id, 64);
    const updates: Record<string, unknown> = {};
    if (req.body?.name !== undefined) updates.name = asCleanString(req.body.name, 140);
    if (req.body?.board !== undefined && VALID_BOARDS.includes(req.body.board)) {
      updates.board = req.body.board;
    }
    if (req.body?.city !== undefined) updates.city = asCleanString(req.body.city, 80);
    if (req.body?.principalName !== undefined) {
      updates.principalName = asCleanString(req.body.principalName, 100);
    }
    if (req.body?.contactEmail !== undefined) {
      updates.contactEmail = asCleanString(req.body.contactEmail, 120);
    }
    if (req.body?.status === 'active' || req.body?.status === 'suspended') {
      updates.status = req.body.status;
    }
    const updated = store.updateSchool(id, updates, req.auth!.user);
    if (!updated) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    res.json({ school: updated });
  });

  // --- Analytics (Multi-School for Super Admin, Own School for School Admin) ---
  app.get('/api/analytics', requireAuth, requirePermission('view_analytics'), (req: AuthedRequest, res) => {
    const scopeId = resolveReadScope(req);
    const includeBreakdown = req.auth!.user.role === 'SUPER_ADMIN';
    res.json(store.getAnalyticsSummary(scopeId, includeBreakdown));
  });

  // --- Students (Tenant-Scoped) ---
  app.get('/api/students', requireAuth, (req: AuthedRequest, res) => {
    const isSuperAdmin = req.auth!.user.role === 'SUPER_ADMIN';
    const canSeeStudents =
      isSuperAdmin ||
      req.auth!.permissions.includes('manage_students') ||
      req.auth!.permissions.includes('view_analytics');
    if (!canSeeStudents) {
      res.status(403).json({ error: 'Access restricted for student directory.' });
      return;
    }
    const scopeId = resolveReadScope(req);
    const wantsPii = req.query.includePii === 'true';
    const includePii =
      wantsPii && (isSuperAdmin || req.auth!.permissions.includes('view_student_pii'));
    res.json({
      students: store.listStudents(scopeId, includePii, includePii ? req.auth!.user : undefined),
    });
  });

  app.get('/api/students/:id/pii', requireAuth, requirePermission('view_student_pii'), (req: AuthedRequest, res) => {
    const id = asCleanString(req.params.id, 64);
    const scopeId = req.auth!.user.role === 'SUPER_ADMIN' ? null : req.auth!.user.schoolId;
    const ownerSchool = store.getStudentOwnerSchoolId(id);
    if (!ownerSchool) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    if (scopeId && ownerSchool !== scopeId) {
      store.appendAudit({
        schoolId: req.auth!.user.schoolId,
        actorId: req.auth!.user.id,
        actorName: req.auth!.user.name,
        actorRole: req.auth!.user.role,
        action: 'CROSS_SCHOOL_ACCESS_DENIED',
        category: 'SECURITY',
        target: `Student ${id}`,
        outcome: 'DENIED',
        details: 'Blocked cross-school student PII decryption attempt.',
      });
      res.status(403).json({ error: 'Cross-school access denied.' });
      return;
    }
    const student = store.getStudentById(id, scopeId, true, req.auth!.user);
    res.json({ student });
  });

  app.post('/api/students', requireAuth, requirePermission('manage_students'), (req: AuthedRequest, res) => {
    try {
      const firstSchool = store.listSchools(null)[0]?.id;
      const targetSchoolId = resolveWriteSchoolId(req, firstSchool);
      if (!targetSchoolId) {
        res.status(400).json({ error: 'Select a valid school before enrolling a student.' });
        return;
      }

      const fullName = asCleanString(req.body?.fullName, 120);
      const gradeLevel = req.body?.gradeLevel as ClassLevel;
      const rawStream = req.body?.stream as AcademicStream | undefined;
      const stream: AcademicStream =
        rawStream && VALID_STREAMS.includes(rawStream)
          ? rawStream
          : gradeLevel === 'Class 11' || gradeLevel === 'Class 12'
          ? 'Science (PCM)'
          : 'General';
      const section = asCleanString(req.body?.section, 24);
      const enrollmentStatus = req.body?.enrollmentStatus as StudentView['enrollmentStatus'];
      const tuitionStatus = req.body?.tuitionStatus as StudentView['tuitionStatus'];
      const advisorName = asCleanString(req.body?.advisorName, 120);

      if (
        !fullName ||
        !VALID_GRADES.includes(gradeLevel) ||
        !VALID_STREAMS.includes(stream) ||
        !section ||
        !VALID_ENROLLMENT_STATUS.includes(enrollmentStatus) ||
        !VALID_TUITION.includes(tuitionStatus)
      ) {
        res.status(400).json({ error: 'Invalid student profile payload.' });
        return;
      }

      const pii = {
        guardianName: asCleanString(req.body?.pii?.guardianName, 120) || 'On File',
        guardianPhone: asCleanString(req.body?.pii?.guardianPhone, 40) || 'Pending',
        guardianEmail: asCleanString(req.body?.pii?.guardianEmail, 120) || 'pending@school.edu',
        homeAddress: asCleanString(req.body?.pii?.homeAddress, 240) || 'Confidential',
        medicalNotes: asCleanString(req.body?.pii?.medicalNotes, 300) || 'None reported.',
      };

      const created = store.createStudent(
        {
          schoolId: targetSchoolId,
          fullName,
          gradeLevel,
          stream,
          section,
          enrollmentStatus,
          attendanceRate: Number(req.body?.attendanceRate ?? 96),
          gpa: Number(req.body?.gpa ?? 3.5),
          tuitionStatus,
          advisorName: advisorName || 'Class Teacher',
          pii,
        },
        req.auth!.user
      );
      res.status(201).json({ student: created });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to enroll student.' });
    }
  });

  app.patch('/api/students/:id', requireAuth, requirePermission('manage_students'), (req: AuthedRequest, res) => {
    const id = asCleanString(req.params.id, 64);
    const scopeId = req.auth!.user.role === 'SUPER_ADMIN' ? null : req.auth!.user.schoolId;
    const ownerSchool = store.getStudentOwnerSchoolId(id);
    if (!ownerSchool) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    if (scopeId && ownerSchool !== scopeId) {
      res.status(403).json({ error: 'Cross-school modification denied.' });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (req.auth!.user.role === 'SUPER_ADMIN' && req.body?.schoolId) {
      updates.schoolId = asCleanString(req.body.schoolId, 64);
    }
    if (req.body?.fullName !== undefined) updates.fullName = asCleanString(req.body.fullName, 120);
    if (req.body?.gradeLevel !== undefined && VALID_GRADES.includes(req.body.gradeLevel)) {
      updates.gradeLevel = req.body.gradeLevel;
    }
    if (req.body?.stream !== undefined && VALID_STREAMS.includes(req.body.stream)) {
      updates.stream = req.body.stream;
    }
    if (req.body?.section !== undefined) updates.section = asCleanString(req.body.section, 24);
    if (
      req.body?.enrollmentStatus !== undefined &&
      VALID_ENROLLMENT_STATUS.includes(req.body.enrollmentStatus)
    ) {
      updates.enrollmentStatus = req.body.enrollmentStatus;
    }
    if (req.body?.tuitionStatus !== undefined && VALID_TUITION.includes(req.body.tuitionStatus)) {
      updates.tuitionStatus = req.body.tuitionStatus;
    }
    if (req.body?.attendanceRate !== undefined) {
      updates.attendanceRate = Number(req.body.attendanceRate);
    }
    if (req.body?.gpa !== undefined) {
      updates.gpa = Number(req.body.gpa);
    }
    if (req.body?.advisorName !== undefined) {
      updates.advisorName = asCleanString(req.body.advisorName, 120);
    }
    if (req.body?.pii && typeof req.body.pii === 'object') {
      updates.pii = {
        guardianName: asCleanString(req.body.pii.guardianName, 120),
        guardianPhone: asCleanString(req.body.pii.guardianPhone, 40),
        guardianEmail: asCleanString(req.body.pii.guardianEmail, 120),
        homeAddress: asCleanString(req.body.pii.homeAddress, 240),
        medicalNotes: asCleanString(req.body.pii.medicalNotes, 300),
      };
    }

    const updated = store.updateStudent(id, scopeId, updates, req.auth!.user);
    res.json({ student: updated });
  });

  app.delete('/api/students/:id', requireAuth, requirePermission('manage_students'), (req: AuthedRequest, res) => {
    const id = asCleanString(req.params.id, 64);
    const scopeId = req.auth!.user.role === 'SUPER_ADMIN' ? null : req.auth!.user.schoolId;
    const ownerSchool = store.getStudentOwnerSchoolId(id);
    if (!ownerSchool) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    if (scopeId && ownerSchool !== scopeId) {
      res.status(403).json({ error: 'Cross-school deletion denied.' });
      return;
    }
    store.deleteStudent(id, scopeId, req.auth!.user);
    res.json({ ok: true });
  });

  // --- Staff & Teachers (Tenant-Scoped) ---
  app.get('/api/staff', requireAuth, (req: AuthedRequest, res) => {
    const isSuperAdmin = req.auth!.user.role === 'SUPER_ADMIN';
    const canSeeStaff =
      isSuperAdmin ||
      req.auth!.permissions.includes('manage_staff') ||
      req.auth!.permissions.includes('view_analytics');
    if (!canSeeStaff) {
      res.status(403).json({ error: 'Access restricted for staff directory.' });
      return;
    }
    const scopeId = resolveReadScope(req);
    const includeSensitive =
      isSuperAdmin || req.auth!.permissions.includes('view_staff_compensation');
    res.json({ staff: store.listStaff(scopeId, includeSensitive) });
  });

  app.post('/api/staff', requireAuth, requirePermission('manage_staff'), (req: AuthedRequest, res) => {
    try {
      const firstSchool = store.listSchools(null)[0]?.id;
      const targetSchoolId = resolveWriteSchoolId(req, firstSchool);
      if (!targetSchoolId) {
        res.status(400).json({ error: 'Select a valid school before adding staff.' });
        return;
      }

      const fullName = asCleanString(req.body?.fullName, 120);
      const email = asCleanString(req.body?.email, 120);
      const title = asCleanString(req.body?.title, 120);
      const department = req.body?.department as StaffView['department'];
      const employmentType = req.body?.employmentType as StaffView['employmentType'];
      const status = req.body?.status as StaffView['status'];
      const clearanceLevel = req.body?.clearanceLevel as StaffView['clearanceLevel'];

      if (
        !fullName ||
        !email.includes('@') ||
        !title ||
        !VALID_DEPARTMENTS.includes(department) ||
        !VALID_EMPLOYMENT.includes(employmentType) ||
        !VALID_STAFF_STATUS.includes(status) ||
        !VALID_CLEARANCE.includes(clearanceLevel)
      ) {
        res.status(400).json({ error: 'Invalid staff profile payload.' });
        return;
      }

      const sensitive = {
        annualSalary: Math.max(0, Number(req.body?.sensitive?.annualSalary ?? 72000)),
        payrollId:
          asCleanString(req.body?.sensitive?.payrollId, 40) ||
          `PAY-${Date.now().toString().slice(-6)}`,
        personalPhone: asCleanString(req.body?.sensitive?.personalPhone, 40) || 'On File',
        emergencyContact: asCleanString(req.body?.sensitive?.emergencyContact, 140) || 'On File',
        taxReference: asCleanString(req.body?.sensitive?.taxReference, 40) || 'TX-PENDING',
      };

      const created = store.createStaff(
        {
          schoolId: targetSchoolId,
          fullName,
          email,
          title,
          department,
          employmentType,
          status,
          classesAssigned: Number(req.body?.classesAssigned ?? 4),
          clearanceLevel,
          sensitive,
        },
        req.auth!.user
      );
      res.status(201).json({ staff: created });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to add staff.' });
    }
  });

  app.patch('/api/staff/:id', requireAuth, requirePermission('manage_staff'), (req: AuthedRequest, res) => {
    const id = asCleanString(req.params.id, 64);
    const scopeId = req.auth!.user.role === 'SUPER_ADMIN' ? null : req.auth!.user.schoolId;
    const ownerSchool = store.getStaffOwnerSchoolId(id);
    if (!ownerSchool) {
      res.status(404).json({ error: 'Staff record not found.' });
      return;
    }
    if (scopeId && ownerSchool !== scopeId) {
      res.status(403).json({ error: 'Cross-school modification denied.' });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (req.auth!.user.role === 'SUPER_ADMIN' && req.body?.schoolId) {
      updates.schoolId = asCleanString(req.body.schoolId, 64);
    }
    if (req.body?.fullName !== undefined) updates.fullName = asCleanString(req.body.fullName, 120);
    if (req.body?.email !== undefined) updates.email = asCleanString(req.body.email, 120);
    if (req.body?.title !== undefined) updates.title = asCleanString(req.body.title, 120);
    if (req.body?.department !== undefined && VALID_DEPARTMENTS.includes(req.body.department)) {
      updates.department = req.body.department;
    }
    if (
      req.body?.employmentType !== undefined &&
      VALID_EMPLOYMENT.includes(req.body.employmentType)
    ) {
      updates.employmentType = req.body.employmentType;
    }
    if (req.body?.status !== undefined && VALID_STAFF_STATUS.includes(req.body.status)) {
      updates.status = req.body.status;
    }
    if (req.body?.classesAssigned !== undefined) {
      updates.classesAssigned = Number(req.body.classesAssigned);
    }
    if (
      req.body?.clearanceLevel !== undefined &&
      VALID_CLEARANCE.includes(req.body.clearanceLevel)
    ) {
      updates.clearanceLevel = req.body.clearanceLevel;
    }
    if (req.body?.sensitive && typeof req.body.sensitive === 'object') {
      updates.sensitive = {
        annualSalary: Math.max(0, Number(req.body.sensitive.annualSalary ?? 0)),
        payrollId: asCleanString(req.body.sensitive.payrollId, 40),
        personalPhone: asCleanString(req.body.sensitive.personalPhone, 40),
        emergencyContact: asCleanString(req.body.sensitive.emergencyContact, 140),
        taxReference: asCleanString(req.body.sensitive.taxReference, 40),
      };
    }

    const updated = store.updateStaff(id, scopeId, updates, req.auth!.user);
    res.json({ staff: updated });
  });

  app.delete('/api/staff/:id', requireAuth, requirePermission('manage_staff'), (req: AuthedRequest, res) => {
    const id = asCleanString(req.params.id, 64);
    const scopeId = req.auth!.user.role === 'SUPER_ADMIN' ? null : req.auth!.user.schoolId;
    const ownerSchool = store.getStaffOwnerSchoolId(id);
    if (!ownerSchool) {
      res.status(404).json({ error: 'Staff record not found.' });
      return;
    }
    if (scopeId && ownerSchool !== scopeId) {
      res.status(403).json({ error: 'Cross-school deletion denied.' });
      return;
    }
    store.deleteStaff(id, scopeId, req.auth!.user);
    res.json({ ok: true });
  });

  // --- Super Admin: RBAC & Users ---
  app.get('/api/rbac/policy', requireAuth, requirePermission('manage_rbac'), (_req, res) => {
    res.json({ policy: store.getRolePolicy() });
  });

  app.put('/api/rbac/policy/:role', requireAuth, requirePermission('manage_rbac'), (req: AuthedRequest, res) => {
    try {
      const role = req.params.role as Role;
      if (!VALID_ROLES.includes(role)) {
        res.status(400).json({ error: 'Invalid role identifier.' });
        return;
      }
      const rawPermissions = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
      const filtered = rawPermissions.filter((p: unknown): p is Permission =>
        VALID_PERMISSIONS.includes(p as Permission)
      );
      const updated = store.updateRolePolicy(role, filtered, req.auth!.user);
      res.json({ policy: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update RBAC.' });
    }
  });

  app.get('/api/users', requireAuth, requirePermission('manage_users'), (_req, res) => {
    res.json({ users: store.listUsers() });
  });

  app.post('/api/users', requireAuth, requirePermission('manage_users'), (req: AuthedRequest, res) => {
    try {
      const name = asCleanString(req.body?.name, 100);
      const email = asCleanString(req.body?.email, 120);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const role = req.body?.role as Role;
      const schoolId = req.body?.schoolId ? asCleanString(req.body.schoolId, 64) : null;
      const department = asCleanString(req.body?.department, 60) || 'Administration';

      if (!name || !email.includes('@') || !VALID_ROLES.includes(role)) {
        res.status(400).json({ error: 'Valid name, email, and role are required.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Account password must be at least 8 characters.' });
        return;
      }

      const created = store.createUser(
        { name, email, password, role, schoolId, department },
        req.auth!.user
      );
      res.status(201).json({ user: created });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create user.' });
    }
  });

  app.patch('/api/users/:id', requireAuth, requirePermission('manage_users'), (req: AuthedRequest, res) => {
    try {
      const id = asCleanString(req.params.id, 64);
      const role =
        req.body?.role && VALID_ROLES.includes(req.body.role) ? (req.body.role as Role) : undefined;
      const schoolId =
        req.body?.schoolId !== undefined
          ? req.body.schoolId
            ? asCleanString(req.body.schoolId, 64)
            : null
          : undefined;
      const status =
        req.body?.status === 'active' || req.body?.status === 'suspended'
          ? req.body.status
          : undefined;
      const department = req.body?.department ? asCleanString(req.body.department, 60) : undefined;

      const updated = store.updateUser(
        id,
        { role, schoolId, status, department },
        req.auth!.user
      );
      if (!updated) {
        res.status(404).json({ error: 'Portal user not found.' });
        return;
      }
      res.json({ user: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update user.' });
    }
  });

  // --- Super Admin: Encryption Vault ---
  app.get('/api/security/encryption', requireAuth, requirePermission('manage_encryption'), (_req, res) => {
    res.json(store.getEncryptionStatus());
  });

  app.post('/api/security/encryption/rotate', requireAuth, requirePermission('manage_encryption'), (req: AuthedRequest, res) => {
    const status = store.rotateEncryptionKeys(req.auth!.user);
    res.json(status);
  });

  // --- Super Admin: Daily Automated Backups ---
  app.get('/api/backups', requireAuth, requirePermission('manage_backups'), (_req, res) => {
    res.json(store.getBackupsOverview());
  });

  app.put('/api/backups/schedule', requireAuth, requirePermission('manage_backups'), (req: AuthedRequest, res) => {
    const schedule = store.updateBackupSchedule(
      {
        enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
        utcHour: req.body?.utcHour !== undefined ? Number(req.body.utcHour) : undefined,
        utcMinute: req.body?.utcMinute !== undefined ? Number(req.body.utcMinute) : undefined,
        retentionDays: req.body?.retentionDays
          ? (Number(req.body.retentionDays) as 7 | 14 | 30 | 90)
          : undefined,
      },
      req.auth!.user
    );
    res.json({ schedule });
  });

  app.post('/api/backups/run', requireAuth, requirePermission('manage_backups'), (req: AuthedRequest, res) => {
    const snapshot = store.createBackup('manual', {
      id: req.auth!.user.id,
      name: req.auth!.user.name,
      role: req.auth!.user.role,
    });
    res.status(201).json({ snapshot });
  });

  app.post('/api/backups/:id/verify', requireAuth, requirePermission('manage_backups'), (req: AuthedRequest, res) => {
    try {
      const id = asCleanString(req.params.id, 64);
      const result = store.verifyBackup(id, req.auth!.user);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed.' });
    }
  });

  app.get('/api/backups/:id/download', requireAuth, requirePermission('manage_backups'), (req: AuthedRequest, res) => {
    try {
      const id = asCleanString(req.params.id, 64);
      const archive = store.readBackupArchive(id);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${archive.filename}"`);
      res.send(archive.content);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Backup not found.' });
    }
  });

  app.post('/api/backups/:id/restore', requireAuth, requirePermission('manage_backups'), (req: AuthedRequest, res) => {
    try {
      const id = asCleanString(req.params.id, 64);
      const result = store.restoreBackup(id, req.auth!.user);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Restore failed.' });
    }
  });

  // --- Audit Logs (Tenant-Scoped) ---
  app.get('/api/audit-logs', requireAuth, requirePermission('view_audit_logs'), (req: AuthedRequest, res) => {
    const scopeId = resolveReadScope(req);
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    res.json({ logs: store.listAuditLogs(scopeId, category, search) });
  });

  // --- Frontend Serving ---
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ScholaVault server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ScholaVault server:', err);
  process.exit(1);
});
