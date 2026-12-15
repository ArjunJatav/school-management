/**
 * Centralized TanStack Query Key Factory & Domain Query Hooks
 * -----------------------------------------------------------
 * Standardizes cache keys and query/mutation ergonomics across the ERP so
 * migrating from the local Zustand mock service to live REST APIs requires
 * zero changes in consuming components.
 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  AcademicService,
  AdmissionService,
  FeeService,
  StaffService,
  StudentService,
  SuperAdminService,
} from '../services/erpService';
import type {
  AdmissionApplication,
  BoardSchoolConfig,
  FeeStructure,
  FeeTransaction,
  SchoolTenant,
  StaffMember,
  StudentRecord,
} from '../types';

export const erpQueryKeys = {
  all: ['bharated-erp'] as const,
  schools: () => [...erpQueryKeys.all, 'schools'] as const,
  students: (schoolId: string) => [...erpQueryKeys.all, 'students', schoolId] as const,
  studentDetail: (studentId: string) => [...erpQueryKeys.all, 'student', studentId] as const,
  admissions: (schoolId: string) => [...erpQueryKeys.all, 'admissions', schoolId] as const,
  feeStructures: (schoolId: string) => [...erpQueryKeys.all, 'fee-structures', schoolId] as const,
  feeTransactions: (schoolId: string) => [...erpQueryKeys.all, 'fee-transactions', schoolId] as const,
  boardConfigs: (schoolId: string) => [...erpQueryKeys.all, 'board-configs', schoolId] as const,
  staff: (schoolId: string) => [...erpQueryKeys.all, 'staff', schoolId] as const,
} as const;

export function useSchoolsQuery(): UseQueryResult<SchoolTenant[]> {
  return useQuery({
    queryKey: erpQueryKeys.schools(),
    queryFn: ({ signal }) => SuperAdminService.getSchools({ signal }),
  });
}

export function useStudentsQuery(schoolId: string): UseQueryResult<StudentRecord[]> {
  return useQuery({
    queryKey: erpQueryKeys.students(schoolId),
    queryFn: ({ signal }) => StudentService.getStudents(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
}

export function useAdmissionsQuery(schoolId: string): UseQueryResult<AdmissionApplication[]> {
  return useQuery({
    queryKey: erpQueryKeys.admissions(schoolId),
    queryFn: ({ signal }) => AdmissionService.getApplications(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
}

export function useFeeStructuresQuery(schoolId: string): UseQueryResult<FeeStructure[]> {
  return useQuery({
    queryKey: erpQueryKeys.feeStructures(schoolId),
    queryFn: ({ signal }) => FeeService.getFeeRecords(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
}

export function useFeeTransactionsQuery(schoolId: string): UseQueryResult<FeeTransaction[]> {
  return useQuery({
    queryKey: erpQueryKeys.feeTransactions(schoolId),
    queryFn: ({ signal }) => FeeService.getTransactions(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
}

export function useBoardConfigsQuery(schoolId: string): UseQueryResult<BoardSchoolConfig[]> {
  return useQuery({
    queryKey: erpQueryKeys.boardConfigs(schoolId),
    queryFn: ({ signal }) => AcademicService.getBoardConfigs(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
}

export function useStaffQuery(schoolId: string): UseQueryResult<StaffMember[]> {
  return useQuery({
    queryKey: erpQueryKeys.staff(schoolId),
    queryFn: ({ signal }) => StaffService.getSchoolStaff(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
}
