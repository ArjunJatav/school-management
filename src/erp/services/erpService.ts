/**
 * Enterprise Frontend Domain Service Layer (Backend-Ready Abstraction)
 * --------------------------------------------------------------------
 * Architectural Guarantees:
 * 1. UI modules never import raw mock arrays directly.
 * 2. Every write operation enforces RBAC via `assertPermission()` and validates
 *    domain invariants using typed `ErpError` instances before mutating state.
 * 3. Every async method accepts an optional `AbortSignal` so TanStack Query
 *    cancellation works identically when swapping to live HTTP (`fetch`/`axios`).
 */
import {
  ATTENDANCE_WEEKLY_DATA,
  FEE_COLLECTION_MONTHLY,
  REVENUE_TREND_DATA,
} from '../data/mockData';
import { assertPermission } from '../config/permissions';
import {
  createNotFoundError,
  createValidationError,
  ErpError,
} from '../lib/errors';
import { createLogger } from '../lib/logger';
import { useErpStore } from '../store/useErpStore';
import type {
  AdmissionApplication,
  BoardSchoolConfig,
  FeeStructure,
  FeeTransaction,
  SchoolTenant,
  StaffMember,
  StudentRecord,
} from '../types';

const log = createLogger('ErpService');

export interface ServiceRequestOptions {
  readonly signal?: AbortSignal;
}

export interface MonthlyCollectionPoint {
  readonly month: string;
  readonly collected: number;
  readonly pending: number;
  readonly expenses: number;
  readonly collectedInr: number;
  readonly expensesInr: number;
}

async function resolveWithSignal<T>(
  payload: T,
  options?: ServiceRequestOptions,
  delayMs = 25
): Promise<T> {
  if (options?.signal?.aborted) {
    throw new ErpError('Request was aborted.', { code: 'NETWORK_ERROR', status: 499 });
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, delayMs);
    options?.signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new ErpError('Request was aborted.', { code: 'NETWORK_ERROR', status: 499 }));
      },
      { once: true }
    );
  });
  return payload;
}

export const StudentService = {
  getStudents: async (
    schoolId: string,
    options?: ServiceRequestOptions
  ): Promise<StudentRecord[]> => {
    const rows = useErpStore.getState().students.filter((s) => s.schoolId === schoolId);
    return resolveWithSignal(rows, options);
  },

  getStudentById: async (
    studentId: string,
    options?: ServiceRequestOptions
  ): Promise<StudentRecord | undefined> => {
    const found = useErpStore.getState().students.find((s) => s.id === studentId);
    return resolveWithSignal(found, options);
  },

  createStudent: async (
    student: Omit<StudentRecord, 'id' | 'admissionNo'>,
    options?: ServiceRequestOptions
  ): Promise<void> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'students.create');
    if (!student.fullName.trim()) {
      throw createValidationError('Student full name is required.', 'fullName');
    }
    state.addStudent(student);
    log.info('Created student record', { schoolId: student.schoolId, className: student.className });
    await resolveWithSignal(undefined, options, 15);
  },

  updateStudent: async (
    id: string,
    patch: Partial<StudentRecord>,
    options?: ServiceRequestOptions
  ): Promise<void> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'students.update');
    if (!state.students.some((s) => s.id === id)) {
      throw createNotFoundError('Student', id);
    }
    state.updateStudent(id, patch);
    await resolveWithSignal(undefined, options, 15);
  },

  deleteStudent: async (id: string, options?: ServiceRequestOptions): Promise<void> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'students.delete');
    if (!state.students.some((s) => s.id === id)) {
      throw createNotFoundError('Student', id);
    }
    state.deleteStudent(id);
    log.info('Deleted student record', { id });
    await resolveWithSignal(undefined, options, 15);
  },
} as const;

export const AdmissionService = {
  getApplications: async (
    schoolId: string,
    options?: ServiceRequestOptions
  ): Promise<AdmissionApplication[]> => {
    const rows = useErpStore.getState().admissions.filter((a) => a.schoolId === schoolId);
    return resolveWithSignal(rows, options);
  },

  createApplication: async (
    app: Omit<AdmissionApplication, 'id' | 'applicationNo' | 'appliedDate'>,
    options?: ServiceRequestOptions
  ): Promise<void> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'admissions.create');
    if (!app.studentName.trim()) {
      throw createValidationError('Applicant name is required.', 'studentName');
    }
    state.addAdmission(app);
    await resolveWithSignal(undefined, options, 15);
  },

  updateApplicationStatus: async (
    id: string,
    status: AdmissionApplication['status'],
    rejectionReason?: string,
    options?: ServiceRequestOptions
  ): Promise<void> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'admissions.approve');
    if (status === 'Rejected' && !rejectionReason?.trim()) {
      throw createValidationError('Rejection reason is mandatory when rejecting an application.', 'rejectionReason');
    }
    state.updateAdmissionStatus(id, status, rejectionReason);
    await resolveWithSignal(undefined, options, 15);
  },
} as const;

export const FeeService = {
  getFeeRecords: async (
    schoolId: string,
    options?: ServiceRequestOptions
  ): Promise<FeeStructure[]> => {
    const rows = useErpStore.getState().feeStructures.filter((f) => f.schoolId === schoolId);
    return resolveWithSignal(rows, options);
  },

  getTransactions: async (
    schoolId: string,
    options?: ServiceRequestOptions
  ): Promise<FeeTransaction[]> => {
    const rows = useErpStore.getState().transactions.filter((t) => t.schoolId === schoolId);
    return resolveWithSignal(rows, options);
  },

  collectFee: async (
    txn: Omit<FeeTransaction, 'id' | 'receiptNo'>,
    options?: ServiceRequestOptions
  ): Promise<FeeTransaction> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'fees.collect');
    if (!Number.isFinite(txn.amountInr) || txn.amountInr <= 0) {
      throw createValidationError('Fee payment amount must be greater than ₹0.', 'amountInr');
    }
    const created = state.recordFeePayment(txn);
    log.info('Recorded fee collection', { receiptNo: created.receiptNo, netPaidInr: created.netPaidInr });
    return resolveWithSignal(created, options, 15);
  },

  generateReceiptPreview: async (
    receiptNo: string,
    options?: ServiceRequestOptions
  ): Promise<FeeTransaction | undefined> => {
    const found = useErpStore.getState().transactions.find((t) => t.receiptNo === receiptNo);
    return resolveWithSignal(found, options);
  },

  getMonthlyCashflowInr: () => FEE_COLLECTION_MONTHLY,

  getMonthlyCollectionSeries: (): MonthlyCollectionPoint[] =>
    FEE_COLLECTION_MONTHLY.map((row) => ({
      month: row.month,
      collected: Number((row.collected / 100000).toFixed(2)),
      pending: Number((row.pending / 100000).toFixed(2)),
      expenses: Number((row.expenses / 100000).toFixed(2)),
      collectedInr: row.collected,
      expensesInr: row.expenses,
    })),
} as const;

export const AcademicService = {
  getAttendanceWeeklySeries: () => ATTENDANCE_WEEKLY_DATA,

  getBoardConfigs: async (
    schoolId: string,
    options?: ServiceRequestOptions
  ): Promise<BoardSchoolConfig[]> => {
    const rows = useErpStore.getState().boardConfigs.filter((c) => c.schoolId === schoolId);
    return resolveWithSignal(rows, options);
  },

  saveBoardConfig: async (
    config: BoardSchoolConfig,
    options?: ServiceRequestOptions
  ): Promise<void> => {
    const state = useErpStore.getState();
    assertPermission(state.user, 'boards.manage');
    if (config.isLocked) {
      throw createValidationError('Locked board configuration versions cannot be modified directly. Clone a new version instead.');
    }
    state.saveBoardConfig(config);
    await resolveWithSignal(undefined, options, 15);
  },
} as const;

export const StaffService = {
  getSchoolStaff: async (
    schoolId: string,
    options?: ServiceRequestOptions
  ): Promise<StaffMember[]> => {
    const rows = useErpStore.getState().staff.filter((s) => s.schoolId === schoolId);
    return resolveWithSignal(rows, options);
  },
} as const;

export const SuperAdminService = {
  getSchools: async (options?: ServiceRequestOptions): Promise<SchoolTenant[]> =>
    resolveWithSignal(useErpStore.getState().schools, options),

  getRevenueTrendSeries: () => REVENUE_TREND_DATA,
} as const;
