import type { SchoolDataScope } from '../types';

export interface SchoolScope {
  schoolId: string;
  branchId: string;
  academicSession?: string;
}

export interface SchoolScopedRecord extends SchoolDataScope {
  schoolId: string;
}

const DATE_FIELDS = [
  'date',
  'appliedDate',
  'startDate',
  'dueDate',
  'fromDate',
  'publishedDate',
  'lastPurchased',
] as const;

function getStringField(record: object, key: string): string | undefined {
  const value: unknown = Reflect.get(record, key);
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function academicSessionForDate(value: string): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;

  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return undefined;

  const year = Number(match[1]);
  const sessionStart = date.getUTCMonth() >= 3 ? year : year - 1;
  return `${sessionStart}-${String((sessionStart + 1) % 100).padStart(2, '0')}`;
}

export function academicSessionForRecord(record: object): string | undefined {
  const explicitSession = getStringField(record, 'academicSession');
  if (explicitSession) return explicitSession;

  for (const field of DATE_FIELDS) {
    const date = getStringField(record, field);
    if (date) {
      const session = academicSessionForDate(date);
      if (session) return session;
    }
  }
  return undefined;
}

export function matchesSchoolScope(
  record: SchoolScopedRecord,
  scope: SchoolScope
): boolean {
  if (
    record.schoolId !== scope.schoolId ||
    (record.branchId && record.branchId !== scope.branchId)
  ) {
    return false;
  }
  const recordSession = academicSessionForRecord(record);
  return !scope.academicSession || !recordSession || recordSession === scope.academicSession;
}

export function initializeSchoolScope<T extends SchoolScopedRecord>(
  records: readonly T[],
  defaultSession?: string
): T[] {
  return records.map((record) => ({
    ...record,
    academicSession: academicSessionForRecord(record) || defaultSession,
  }));
}
