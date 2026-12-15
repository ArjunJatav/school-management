import { create } from 'zustand';
import dayjs from 'dayjs';
import type {
  AcademicEvent,
  AdmissionApplication,
  AttendanceEntry,
  AuditLog,
  AuthUser,
  BoardSchoolConfig,
  ClassSectionConfig,
  CommunicationNotice,
  EducationBoard,
  ErpRoute,
  ExamResultRecord,
  ExamSchedule,
  ExpenseRecord,
  FeeStructure,
  FeeTransaction,
  IndianStateConfig,
  InventoryItem,
  LanguageConfig,
  LeaveRequest,
  LibraryBook,
  ParentComplaint,
  ScholarshipDiscount,
  SchoolTenant,
  StaffMember,
  StudentRecord,
  SubscriptionPlan,
  SubscriptionRecord,
  SupportTicket,
  SystemModuleFlag,
  TimetableSlot,
  TransportRoute,
  UserRole,
} from '../types';
import {
  DEMO_USERS,
  INITIAL_ADMISSIONS,
  INITIAL_ATTENDANCE,
  INITIAL_AUDIT_LOGS,
  INITIAL_BOARD_CONFIGS,
  INITIAL_BOARDS,
  INITIAL_BOOKS,
  INITIAL_CLASS_SECTIONS,
  INITIAL_COMPLAINTS,
  INITIAL_EVENTS,
  INITIAL_EXAMS,
  INITIAL_EXPENSES,
  INITIAL_FEE_STRUCTURES,
  INITIAL_INVENTORY,
  INITIAL_LANGUAGES,
  INITIAL_LEAVES,
  INITIAL_MODULE_FLAGS,
  INITIAL_NOTICES,
  INITIAL_PLANS,
  INITIAL_RESULTS,
  INITIAL_ROUTES,
  INITIAL_SCHOLARSHIPS,
  INITIAL_SCHOOLS,
  INITIAL_STAFF,
  INITIAL_STATES,
  INITIAL_STUDENTS,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_TICKETS,
  INITIAL_TIMETABLE,
  INITIAL_TRANSACTIONS,
} from '../data/mockData';
import { z } from 'zod';
import { uid } from '../lib/utils';
import { createTypedStorage } from '../lib/storage';
import { initializeSchoolScope } from '../lib/schoolScope';
import {
  defaultRouteForRole,
  isValidRoute,
  ROLE_ALLOWED_ROUTES,
} from '../config/permissions';

export { defaultRouteForRole, ROLE_ALLOWED_ROUTES };

interface ErpState {
  // Auth & Shell UI
  user: AuthUser | null;
  activeRoute: ErpRoute;
  activeSchoolId: string;
  activeBranchId: string;
  academicSession: string;
  language: string;
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  notifications: { id: string; title: string; time: string; read: boolean }[];

  // Domain Datasets (cleanly isolated from UI for future backend API swap)
  schools: SchoolTenant[];
  boards: EducationBoard[];
  states: IndianStateConfig[];
  languages: LanguageConfig[];
  plans: SubscriptionPlan[];
  subscriptions: SubscriptionRecord[];
  tickets: SupportTicket[];
  moduleFlags: SystemModuleFlag[];
  auditLogs: AuditLog[];
  boardConfigs: BoardSchoolConfig[];
  admissions: AdmissionApplication[];
  students: StudentRecord[];
  classSections: ClassSectionConfig[];
  events: AcademicEvent[];
  attendance: AttendanceEntry[];
  timetable: TimetableSlot[];
  exams: ExamSchedule[];
  results: ExamResultRecord[];
  feeStructures: FeeStructure[];
  transactions: FeeTransaction[];
  scholarships: ScholarshipDiscount[];
  expenses: ExpenseRecord[];
  staff: StaffMember[];
  leaves: LeaveRequest[];
  routes: TransportRoute[];
  books: LibraryBook[];
  inventory: InventoryItem[];
  notices: CommunicationNotice[];
  complaints: ParentComplaint[];

  // Auth & Shell Actions
  loginAsRole: (role: UserRole, schoolId?: string, customEmail?: string) => void;
  logout: () => void;
  setRoute: (route: ErpRoute) => void;
  setActiveSchool: (schoolId: string) => void;
  setActiveBranch: (branchId: string) => void;
  setAcademicSession: (session: string) => void;
  setLanguage: (lang: string) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  markAllNotificationsRead: () => void;

  // Domain Mutations
  addAuditLog: (module: string, action: string, details: string, status?: AuditLog['status']) => void;
  addSchool: (school: Omit<SchoolTenant, 'id' | 'createdAt'>) => void;
  updateSchoolStatus: (id: string, status: SchoolTenant['status']) => void;
  updateSchoolProfile: (id: string, patch: Partial<SchoolTenant>) => void;
  addBoard: (board: Omit<EducationBoard, 'id'>) => void;
  toggleBoardStatus: (id: string) => void;
  toggleStateEnabled: (code: string) => void;
  toggleLanguageEnabled: (code: string) => void;
  addPlan: (plan: Omit<SubscriptionPlan, 'id'>) => void;
  updateTicketStatus: (id: string, status: SupportTicket['status']) => void;
  toggleModuleFlag: (id: string) => void;

  // Board Configuration Engine
  saveBoardConfig: (config: BoardSchoolConfig) => void;
  cloneBoardConfigVersion: (source: BoardSchoolConfig, nextYear: string, nextVersion: string) => BoardSchoolConfig;

  // Admissions & Students
  addAdmission: (app: Omit<AdmissionApplication, 'id' | 'applicationNo' | 'appliedDate'>) => void;
  updateAdmissionStatus: (id: string, status: AdmissionApplication['status'], rejectionReason?: string) => void;
  toggleAdmissionDoc: (id: string, key: keyof AdmissionApplication['documents']) => void;
  addStudent: (student: Omit<StudentRecord, 'id' | 'admissionNo'>) => void;
  updateStudent: (id: string, patch: Partial<StudentRecord>) => void;
  deleteStudent: (id: string) => void;

  // Academics, Attendance, Timetable, Exams
  addClassSection: (cls: Omit<ClassSectionConfig, 'id'>) => void;
  addAcademicEvent: (evt: Omit<AcademicEvent, 'id'>) => void;
  markAttendance: (entry: Omit<AttendanceEntry, 'id'>) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => { ok: boolean; conflict?: string };
  deleteTimetableSlot: (id: string) => void;
  addExam: (exam: Omit<ExamSchedule, 'id'>) => void;
  updateExamStatus: (id: string, status: ExamSchedule['status']) => void;
  saveExamResult: (result: Omit<ExamResultRecord, 'id'>) => void;
  approveResult: (id: string, status: ExamResultRecord['approvalStatus']) => void;

  // Finance
  addFeeStructure: (fee: Omit<FeeStructure, 'id'>) => void;
  recordFeePayment: (txn: Omit<FeeTransaction, 'id' | 'receiptNo'>) => FeeTransaction;
  updateTransactionStatus: (id: string, status: FeeTransaction['status']) => void;
  addScholarship: (item: Omit<ScholarshipDiscount, 'id'>) => void;
  addExpense: (exp: Omit<ExpenseRecord, 'id' | 'voucherNo'>) => void;
  updateExpenseStatus: (id: string, status: ExpenseRecord['status']) => void;

  // Staff, Leave, Transport, Library, Inventory, Communication, Complaints
  addStaff: (member: Omit<StaffMember, 'id' | 'employeeCode'>) => void;
  updateStaff: (id: string, patch: Partial<StaffMember>) => void;
  addLeaveRequest: (leave: Omit<LeaveRequest, 'id'>) => void;
  updateLeaveStatus: (id: string, status: LeaveRequest['status']) => void;
  addTransportRoute: (route: Omit<TransportRoute, 'id'>) => void;
  addLibraryBook: (book: Omit<LibraryBook, 'id'>) => void;
  toggleBookIssue: (id: string, studentName?: string) => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => void;
  publishNotice: (notice: Omit<CommunicationNotice, 'id' | 'publishedDate'>) => void;
  updateComplaintStatus: (id: string, status: ParentComplaint['status'], note?: string) => void;
}

const DEMO_SESSION_KEY = 'bharated_erp_demo_session_v1';
const initializeSchoolRecords = <
  T extends { schoolId: string; branchId?: string; academicSession?: string },
>(records: readonly T[]) => initializeSchoolScope(records, '2026-27');

const persistedUserSchema: z.ZodType<AuthUser> = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT']),
  schoolId: z.string().nullable(),
  branchId: z.string().nullable(),
  designation: z.string(),
  avatarUrl: z.string().optional(),
});

const persistedSessionSchema = z.object({
  user: persistedUserSchema.nullable(),
  activeRoute: z.string().refine(isValidRoute, 'Invalid ERP route') as z.ZodType<ErpRoute>,
  activeSchoolId: z.string(),
  activeBranchId: z.string(),
  academicSession: z.string(),
  theme: z.enum(['light', 'dark']),
});

type PersistedDemoSession = z.infer<typeof persistedSessionSchema>;

const DEFAULT_PERSISTED_SESSION: PersistedDemoSession = {
  user: null,
  activeRoute: 'sa-dashboard',
  activeSchoolId: 'SCH-001',
  activeBranchId: 'BR-001-A',
  academicSession: '2026-27',
  theme: 'light',
};

const demoSessionStorage = createTypedStorage<PersistedDemoSession>(
  DEMO_SESSION_KEY,
  persistedSessionSchema
);

function loadDemoSession(): Partial<PersistedDemoSession> {
  const parsed = demoSessionStorage.read();
  if (!parsed) return {};
  if (typeof document !== 'undefined' && parsed.theme === 'dark') {
    document.documentElement.classList.add('dark');
  }
  return parsed;
}

function saveDemoSession(patch: Partial<PersistedDemoSession>): void {
  demoSessionStorage.patch(patch, DEFAULT_PERSISTED_SESSION);
}

function clearDemoSession(): void {
  demoSessionStorage.clear();
}

const initialPersisted = loadDemoSession();
const initialActiveSchoolId = initialPersisted.activeSchoolId || 'SCH-001';
const initialSchool = INITIAL_SCHOOLS.find((school) => school.id === initialActiveSchoolId) || INITIAL_SCHOOLS[0];
const initialActiveBranchId =
  initialSchool.branches.find((branch) => branch.id === initialPersisted.activeBranchId)?.id ||
  initialSchool.branches[0]?.id ||
  '';

export const useErpStore = create<ErpState>((set, get) => ({
  user: initialPersisted.user ?? null,
  activeRoute: initialPersisted.activeRoute ?? 'sa-dashboard',
  activeSchoolId: initialActiveSchoolId,
  activeBranchId: initialActiveBranchId,
  academicSession: initialPersisted.academicSession ?? '2026-27',
  language: 'en',
  theme: initialPersisted.theme ?? 'light',
  sidebarCollapsed: false,
  notifications: [
    { id: 'N-1', title: '2 new school registrations awaiting Super Admin review', time: '14 min ago', read: false },
    { id: 'N-2', title: 'PT-2 Class 10 results submitted for Principal approval', time: '1 hr ago', read: false },
    { id: 'N-3', title: 'Q3 overdue fee reminder batch ready (₹32,700 pending)', time: '3 hrs ago', read: false },
  ],

  schools: INITIAL_SCHOOLS,
  boards: INITIAL_BOARDS,
  states: INITIAL_STATES,
  languages: INITIAL_LANGUAGES,
  plans: INITIAL_PLANS,
  subscriptions: INITIAL_SUBSCRIPTIONS,
  tickets: INITIAL_TICKETS,
  moduleFlags: INITIAL_MODULE_FLAGS,
  auditLogs: INITIAL_AUDIT_LOGS,
  boardConfigs: INITIAL_BOARD_CONFIGS,
  admissions: initializeSchoolRecords(INITIAL_ADMISSIONS),
  students: initializeSchoolRecords(INITIAL_STUDENTS),
  classSections: initializeSchoolRecords(INITIAL_CLASS_SECTIONS),
  events: initializeSchoolRecords(INITIAL_EVENTS),
  attendance: initializeSchoolRecords(INITIAL_ATTENDANCE),
  timetable: initializeSchoolRecords(INITIAL_TIMETABLE),
  exams: initializeSchoolRecords(INITIAL_EXAMS),
  results: initializeSchoolRecords(INITIAL_RESULTS),
  feeStructures: initializeSchoolRecords(INITIAL_FEE_STRUCTURES),
  transactions: initializeSchoolRecords(INITIAL_TRANSACTIONS),
  scholarships: initializeSchoolRecords(INITIAL_SCHOLARSHIPS),
  expenses: initializeSchoolRecords(INITIAL_EXPENSES),
  staff: initializeSchoolRecords(INITIAL_STAFF),
  leaves: initializeSchoolRecords(INITIAL_LEAVES),
  routes: INITIAL_ROUTES,
  books: INITIAL_BOOKS,
  inventory: INITIAL_INVENTORY,
  notices: initializeSchoolRecords(INITIAL_NOTICES),
  complaints: initializeSchoolRecords(INITIAL_COMPLAINTS),

  loginAsRole: (role, schoolId, customEmail) => {
    const baseUser = DEMO_USERS[role];
    const resolvedSchoolId = role === 'SUPER_ADMIN' ? null : schoolId || baseUser.schoolId || 'SCH-001';
    const targetSchool = get().schools.find((s) => s.id === resolvedSchoolId) || get().schools[0];
    const nextUser: AuthUser = {
      ...baseUser,
      email: customEmail || baseUser.email,
      schoolId: resolvedSchoolId,
      branchId: role === 'SUPER_ADMIN' ? null : targetSchool?.branches[0]?.id || null,
    };
    const nextRoute = defaultRouteForRole(role);
    const nextSchoolId = resolvedSchoolId || 'SCH-001';
    const nextBranchId = targetSchool?.branches[0]?.id || 'BR-001-A';
    set({
      user: nextUser,
      activeRoute: nextRoute,
      activeSchoolId: nextSchoolId,
      activeBranchId: nextBranchId,
    });
    saveDemoSession({
      user: nextUser,
      activeRoute: nextRoute,
      activeSchoolId: nextSchoolId,
      activeBranchId: nextBranchId,
      academicSession: get().academicSession,
      theme: get().theme,
    });
    get().addAuditLog('Auth', 'USER_SIGN_IN', `Authenticated as ${role}${targetSchool && role !== 'SUPER_ADMIN' ? ` (${targetSchool.name})` : ''}.`);
  },

  logout: () => {
    clearDemoSession();
    set({ user: null });
  },

  setRoute: (route) => {
    set({ activeRoute: route });
    saveDemoSession({ activeRoute: route });
  },

  setActiveSchool: (schoolId) => {
    const school = get().schools.find((s) => s.id === schoolId);
    const nextBranchId = school?.branches[0]?.id || '';
    set({
      activeSchoolId: schoolId,
      activeBranchId: nextBranchId,
    });
    saveDemoSession({ activeSchoolId: schoolId, activeBranchId: nextBranchId });
  },

  setActiveBranch: (branchId) => {
    set({ activeBranchId: branchId });
    saveDemoSession({ activeBranchId: branchId });
  },
  setAcademicSession: (academicSession) => {
    set({ academicSession });
    saveDemoSession({ academicSession });
  },
  setLanguage: (language) => set({ language }),

  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
    set({ theme: next });
    saveDemoSession({ theme: next });
  },

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  markAllNotificationsRead: () =>
    set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),

  addAuditLog: (module, action, details, status = 'Completed') => {
    const u = get().user;
    const school = get().schools.find((s) => s.id === (u?.schoolId || get().activeSchoolId));
    const entry: AuditLog = {
      id: uid('AUD'),
      timestamp: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      actor: u?.name || 'System',
      role: u?.role || 'SUPER_ADMIN',
      schoolName: u?.role === 'SUPER_ADMIN' ? 'Platform Global' : school?.name || 'Platform Global',
      module,
      action,
      status,
      details,
    };
    set((s) => ({ auditLogs: [entry, ...s.auditLogs] }));
  },

  addSchool: (school) => {
    const created: SchoolTenant = {
      ...school,
      id: uid('SCH'),
      createdAt: dayjs().format('YYYY-MM-DD'),
    };
    set((s) => ({ schools: [created, ...s.schools] }));
    get().addAuditLog('Schools', 'ONBOARD_SCHOOL', `Registered ${created.name} (${created.boardName}, ${created.state}).`);
  },

  updateSchoolStatus: (id, status) => {
    const target = get().schools.find((s) => s.id === id);
    set((s) => ({
      schools: s.schools.map((sch) => (sch.id === id ? { ...sch, status } : sch)),
    }));
    if (target) {
      get().addAuditLog('Schools', 'UPDATE_SCHOOL_STATUS', `Changed ${target.name} status to ${status}.`);
    }
  },

  updateSchoolProfile: (id, patch) => {
    set((s) => ({
      schools: s.schools.map((sch) => (sch.id === id ? { ...sch, ...patch } : sch)),
    }));
    get().addAuditLog('School Profile', 'UPDATE_SCHOOL_CONFIG', `Updated institutional settings for ${id}.`);
  },

  addBoard: (board) => {
    set((s) => ({ boards: [{ ...board, id: uid('BRD') }, ...s.boards] }));
    get().addAuditLog('Boards', 'CREATE_BOARD', `Added education board ${board.code} (${board.name}).`);
  },

  toggleBoardStatus: (id) =>
    set((s) => ({
      boards: s.boards.map((b) =>
        b.id === id ? { ...b, status: b.status === 'Active' ? 'Inactive' : 'Active' } : b
      ),
    })),

  toggleStateEnabled: (code) =>
    set((s) => ({
      states: s.states.map((st) => (st.code === code ? { ...st, enabled: !st.enabled } : st)),
    })),

  toggleLanguageEnabled: (code) =>
    set((s) => ({
      languages: s.languages.map((l) => (l.code === code ? { ...l, enabled: !l.enabled } : l)),
    })),

  addPlan: (plan) => {
    set((s) => ({ plans: [...s.plans, { ...plan, id: uid('PLN') }] }));
    get().addAuditLog('Subscriptions', 'CREATE_PLAN', `Created SaaS plan ${plan.name}.`);
  },

  updateTicketStatus: (id, status) => {
    set((s) => ({
      tickets: s.tickets.map((t) =>
        t.id === id ? { ...t, status, lastUpdated: dayjs().format('YYYY-MM-DD') } : t
      ),
    }));
    get().addAuditLog('Support', 'UPDATE_TICKET', `Ticket ${id} moved to ${status}.`);
  },

  toggleModuleFlag: (id) =>
    set((s) => ({
      moduleFlags: s.moduleFlags.map((m) =>
        m.id === id ? { ...m, enabledGlobally: !m.enabledGlobally } : m
      ),
    })),

  saveBoardConfig: (config) => {
    const stamped: BoardSchoolConfig = {
      ...config,
      version: config.version || 'v1.0',
      effectiveFrom: config.effectiveFrom || dayjs().format('YYYY-MM-DD'),
    };
    set((s) => {
      const exists = s.boardConfigs.some((c) => c.id === stamped.id);
      return {
        boardConfigs: exists
          ? s.boardConfigs.map((c) => (c.id === stamped.id ? stamped : c))
          : [stamped, ...s.boardConfigs],
      };
    });
    get().addAuditLog(
      'Board Engine',
      'SAVE_BOARD_CONFIG',
      `Saved ${stamped.boardCode} (${stamped.version}) configuration for ${stamped.academicYear}.`
    );
  },

  cloneBoardConfigVersion: (source, nextYear, nextVersion) => {
    const cloned: BoardSchoolConfig = {
      ...source,
      id: uid('BCFG'),
      academicYear: nextYear,
      version: nextVersion,
      effectiveFrom: dayjs().format('YYYY-MM-DD'),
      isLocked: false,
    };
    set((s) => ({
      boardConfigs: [
        cloned,
        ...s.boardConfigs.map((c) => (c.id === source.id ? { ...c, isLocked: true } : c)),
      ],
    }));
    get().addAuditLog(
      'Board Engine',
      'CLONE_BOARD_VERSION',
      `Cloned ${source.boardCode} to ${nextVersion} (${nextYear}); locked prior snapshot.`
    );
    return cloned;
  },

  addAdmission: (app) => {
    const created: AdmissionApplication = {
      ...app,
      branchId: app.branchId || get().activeBranchId,
      academicSession: app.academicSession || get().academicSession,
      id: uid('ADM'),
      applicationNo: `APP-${dayjs().format('YYYY')}-${Math.floor(1000 + Math.random() * 8999)}`,
      appliedDate: dayjs().format('YYYY-MM-DD'),
    };
    set((s) => ({ admissions: [created, ...s.admissions] }));
    get().addAuditLog('Admissions', 'NEW_APPLICATION', `Logged application ${created.applicationNo} for ${created.studentName}.`);
  },

  updateAdmissionStatus: (id, status, rejectionReason) => {
    const app = get().admissions.find((a) => a.id === id);
    set((s) => ({
      admissions: s.admissions.map((a) =>
        a.id === id ? { ...a, status, rejectionReason: rejectionReason ?? a.rejectionReason } : a
      ),
    }));
    if (app && status === 'Approved') {
      get().addStudent({
        schoolId: app.schoolId,
        branchId: app.branchId || get().activeBranchId || 'BR-001-A',
        rollNo: `${app.applyingClass.replace('Class ', '')}A-${Math.floor(20 + Math.random() * 40)}`,
        fullName: app.studentName,
        gender: 'Other',
        dob: '2014-06-15',
        bloodGroup: 'O+',
        admissionDate: app.appliedDate,
        className: app.applyingClass,
        section: 'A',
        stream: (app.stream as StudentRecord['stream']) || 'General',
        academicSession: app.academicSession || get().academicSession,
        status: 'Active',
        attendancePercent: 100,
        overallPercent: 0,
        feeBalanceInr: 26000,
        guardianName: app.guardianName,
        guardianRelation: 'Parent',
        guardianPhone: app.guardianPhone,
        guardianEmail: app.guardianEmail,
        documents: app.documents,
        address: 'Registered via Online Admission',
        city: 'New Delhi',
        state: 'Delhi (NCT)',
        previousSchool: app.previousSchool,
        medicalInfo: 'Pending medical form',
        documentsVerified: Object.values(app.documents).every(Boolean),
      });
    }
    if (app) {
      get().addAuditLog('Admissions', 'UPDATE_APPLICATION', `Application ${app.applicationNo} marked ${status}.`);
    }
  },

  toggleAdmissionDoc: (id, key) =>
    set((s) => ({
      admissions: s.admissions.map((a) =>
        a.id === id ? { ...a, documents: { ...a.documents, [key]: !a.documents[key] } } : a
      ),
    })),

  addStudent: (student) => {
    const created: StudentRecord = {
      ...student,
      branchId: student.branchId || get().activeBranchId,
      academicSession: student.academicSession || get().academicSession,
      id: uid('STU'),
      admissionNo: `ERP-${dayjs().format('YYYY')}-${Math.floor(1000 + Math.random() * 8999)}`,
    };
    set((s) => ({ students: [created, ...s.students] }));
    get().addAuditLog('Students', 'ENROLL_STUDENT', `Enrolled ${created.fullName} in ${created.className}-${created.section}.`);
  },

  updateStudent: (id, patch) => {
    set((s) => ({
      students: s.students.map((st) => (st.id === id ? { ...st, ...patch } : st)),
    }));
    get().addAuditLog('Students', 'UPDATE_STUDENT', `Updated profile for student ${id}.`);
  },

  deleteStudent: (id) => {
    const target = get().students.find((s) => s.id === id);
    set((s) => ({ students: s.students.filter((st) => st.id !== id) }));
    if (target) {
      get().addAuditLog('Students', 'REMOVE_STUDENT', `Removed student record ${target.fullName} (${target.admissionNo}).`);
    }
  },

  addClassSection: (cls) =>
    set((s) => ({
      classSections: [
        ...s.classSections,
        {
          ...cls,
          branchId: cls.branchId || get().activeBranchId,
          academicSession: cls.academicSession || get().academicSession,
          id: uid('CLS'),
        },
      ],
    })),

  addAcademicEvent: (evt) =>
    set((s) => ({
      events: [
        {
          ...evt,
          branchId: evt.branchId || get().activeBranchId,
          academicSession: evt.academicSession || get().academicSession,
          id: uid('EVT'),
        },
        ...s.events,
      ],
    })),

  markAttendance: (entry) =>
    set((s) => {
      const scopedEntry = {
        ...entry,
        branchId: entry.branchId || get().activeBranchId,
        academicSession: entry.academicSession || get().academicSession,
      };
      const idx = s.attendance.findIndex(
        (a) =>
          a.studentId === scopedEntry.studentId &&
          a.date === scopedEntry.date &&
          a.branchId === scopedEntry.branchId &&
          a.academicSession === scopedEntry.academicSession
      );
      if (idx >= 0) {
        const copy = [...s.attendance];
        copy[idx] = { ...copy[idx], ...scopedEntry };
        return { attendance: copy };
      }
      return { attendance: [{ ...scopedEntry, id: uid('ATT') }, ...s.attendance] };
    }),

  addTimetableSlot: (slot) => {
    const scopedSlot = {
      ...slot,
      branchId: slot.branchId || get().activeBranchId,
      academicSession: slot.academicSession || get().academicSession,
    };
    const existing = get().timetable.find(
      (t) =>
        t.schoolId === scopedSlot.schoolId &&
        t.branchId === scopedSlot.branchId &&
        t.academicSession === scopedSlot.academicSession &&
        t.day === scopedSlot.day &&
        t.period === scopedSlot.period &&
        (t.teacherId === scopedSlot.teacherId ||
          (t.className === scopedSlot.className && t.section === scopedSlot.section))
    );
    if (existing) {
      const reason =
        existing.teacherId === scopedSlot.teacherId
          ? `Conflict detected: ${scopedSlot.teacherName} is already teaching ${existing.className}-${existing.section} in Period ${scopedSlot.period} on ${scopedSlot.day}.`
          : `Conflict detected: ${scopedSlot.className}-${scopedSlot.section} already has ${existing.subject} scheduled in Period ${scopedSlot.period} on ${scopedSlot.day}.`;
      return { ok: false, conflict: reason };
    }
    set((s) => ({ timetable: [...s.timetable, { ...scopedSlot, id: uid('TT') }] }));
    return { ok: true };
  },

  deleteTimetableSlot: (id) =>
    set((s) => ({ timetable: s.timetable.filter((t) => t.id !== id) })),

  addExam: (exam) => {
    set((s) => ({
      exams: [
        {
          ...exam,
          branchId: exam.branchId || get().activeBranchId,
          academicSession: exam.academicSession || get().academicSession,
          id: uid('EXM'),
        },
        ...s.exams,
      ],
    }));
    get().addAuditLog('Examinations', 'SCHEDULE_EXAM', `Scheduled ${exam.name} for ${exam.className}.`);
  },

  updateExamStatus: (id, status) =>
    set((s) => ({
      exams: s.exams.map((e) => (e.id === id ? { ...e, status } : e)),
    })),

  saveExamResult: (result) => {
    set((s) => ({
      results: [
        {
          ...result,
          branchId: result.branchId || get().activeBranchId,
          academicSession: result.academicSession || get().academicSession,
          id: uid('RES'),
        },
        ...s.results,
      ],
    }));
    get().addAuditLog('Examinations', 'ENTER_MARKS', `Recorded ${result.examName} marks for ${result.studentName} (${result.percentage}%).`);
  },

  approveResult: (id, approvalStatus) => {
    set((s) => ({
      results: s.results.map((r) => (r.id === id ? { ...r, approvalStatus } : r)),
    }));
    get().addAuditLog('Results', 'PRINCIPAL_RESULT_APPROVAL', `Result ${id} set to ${approvalStatus}.`);
  },

  addFeeStructure: (fee) =>
    set((s) => ({
      feeStructures: [
        {
          ...fee,
          branchId: fee.branchId || get().activeBranchId,
          academicSession: fee.academicSession || get().academicSession,
          id: uid('FEE'),
        },
        ...s.feeStructures,
      ],
    })),

  recordFeePayment: (txn) => {
    const student = get().students.find((item) => item.id === txn.studentId);
    const created: FeeTransaction = {
      ...txn,
      branchId: txn.branchId || student?.branchId || get().activeBranchId,
      academicSession: txn.academicSession || student?.academicSession || get().academicSession,
      id: uid('TXN'),
      receiptNo: `RCP-${dayjs().format('YYYY')}-${Math.floor(1000 + Math.random() * 8999)}`,
    };
    set((s) => ({
      transactions: [created, ...s.transactions],
      students: s.students.map((st) =>
        st.id === created.studentId
          ? { ...st, feeBalanceInr: Math.max(0, st.feeBalanceInr - created.netPaidInr) }
          : st
      ),
    }));
    get().addAuditLog('Finance', 'COLLECT_FEE', `Collected ₹${created.netPaidInr.toLocaleString('en-IN')} from ${created.studentName} (${created.receiptNo}).`);
    return created;
  },

  updateTransactionStatus: (id, status) => {
    set((s) => ({
      transactions: s.transactions.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
    get().addAuditLog('Finance', 'UPDATE_TRANSACTION', `Transaction ${id} marked ${status}.`);
  },

  addScholarship: (item) =>
    set((s) => ({
      scholarships: [
        {
          ...item,
          branchId: item.branchId || get().activeBranchId,
          academicSession: item.academicSession || get().academicSession,
          id: uid('SCHOL'),
        },
        ...s.scholarships,
      ],
    })),

  addExpense: (exp) => {
    const created: ExpenseRecord = {
      ...exp,
      branchId: exp.branchId || get().activeBranchId,
      academicSession: exp.academicSession || get().academicSession,
      id: uid('EXP'),
      voucherNo: `VCH-${dayjs().format('YYYY')}-${Math.floor(400 + Math.random() * 599)}`,
    };
    set((s) => ({ expenses: [created, ...s.expenses] }));
    get().addAuditLog('Finance', 'LOG_EXPENSE', `Recorded voucher ${created.voucherNo} (₹${created.amountInr.toLocaleString('en-IN')}).`);
  },

  updateExpenseStatus: (id, status) =>
    set((s) => ({
      expenses: s.expenses.map((e) => (e.id === id ? { ...e, status } : e)),
    })),

  addStaff: (member) => {
    const created: StaffMember = {
      ...member,
      branchId: member.branchId || get().activeBranchId,
      academicSession: member.academicSession || get().academicSession,
      id: uid('STF'),
      employeeCode: `EMP-${Math.floor(300 + Math.random() * 699)}`,
    };
    set((s) => ({ staff: [created, ...s.staff] }));
    get().addAuditLog('HR & Staff', 'ADD_STAFF', `Added ${created.fullName} (${created.designation}).`);
  },

  updateStaff: (id, patch) =>
    set((s) => ({
      staff: s.staff.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    })),

  addLeaveRequest: (leave) =>
    set((s) => ({
      leaves: [
        {
          ...leave,
          branchId: leave.branchId || get().activeBranchId,
          academicSession: leave.academicSession || get().academicSession,
          id: uid('LV'),
        },
        ...s.leaves,
      ],
    })),

  updateLeaveStatus: (id, status) => {
    set((s) => ({
      leaves: s.leaves.map((l) => (l.id === id ? { ...l, status } : l)),
    }));
    get().addAuditLog('Leave Management', 'UPDATE_LEAVE', `Leave request ${id} marked ${status}.`);
  },

  addTransportRoute: (route) =>
    set((s) => ({
      routes: [
        {
          ...route,
          branchId: route.branchId || get().activeBranchId,
          academicSession: route.academicSession || get().academicSession,
          id: uid('RT'),
        },
        ...s.routes,
      ],
    })),

  addLibraryBook: (book) =>
    set((s) => ({
      books: [
        {
          ...book,
          branchId: book.branchId || get().activeBranchId,
          academicSession: book.academicSession || get().academicSession,
          id: uid('BK'),
        },
        ...s.books,
      ],
    })),

  toggleBookIssue: (id, studentName) =>
    set((s) => ({
      books: s.books.map((b) => {
        if (b.id !== id) return b;
        if (studentName) {
          return {
            ...b,
            availableCopies: Math.max(0, b.availableCopies - 1),
            issuedTo: studentName,
            dueDate: dayjs().add(14, 'day').format('YYYY-MM-DD'),
          };
        }
        return {
          ...b,
          availableCopies: Math.min(b.totalCopies, b.availableCopies + 1),
          issuedTo: undefined,
          dueDate: undefined,
          fineInr: 0,
        };
      }),
    })),

  addInventoryItem: (item) =>
    set((s) => ({
      inventory: [
        {
          ...item,
          branchId: item.branchId || get().activeBranchId,
          academicSession: item.academicSession || get().academicSession,
          id: uid('INV'),
        },
        ...s.inventory,
      ],
    })),

  publishNotice: (notice) => {
    const created: CommunicationNotice = {
      ...notice,
      branchId: notice.branchId || get().activeBranchId,
      academicSession: notice.academicSession || get().academicSession,
      id: uid('NTC'),
      publishedDate: dayjs().format('YYYY-MM-DD'),
    };
    set((s) => ({ notices: [created, ...s.notices] }));
    get().addAuditLog('Communication', 'PUBLISH_NOTICE', `Published "${created.title}" via ${created.channel}.`);
  },

  updateComplaintStatus: (id, status, resolutionNote) => {
    set((s) => ({
      complaints: s.complaints.map((c) =>
        c.id === id ? { ...c, status, resolutionNote: resolutionNote ?? c.resolutionNote } : c
      ),
    }));
    get().addAuditLog('Parent Complaints', 'UPDATE_COMPLAINT', `Complaint ${id} updated to ${status}.`);
  },
}));
