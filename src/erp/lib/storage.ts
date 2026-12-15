/**
 * Schema-Validated Local Storage Adapter
 * --------------------------------------
 * Safely reads/writes JSON payloads in browser storage with:
 * - SSR / private-browsing / quota-exceeded fault tolerance
 * - Runtime Zod schema validation so corrupted or legacy payloads never crash boot
 */
import type { ZodType } from 'zod';
import { createLogger } from './logger';

const log = createLogger('Storage');

export interface TypedStorage<T> {
  read: () => T | null;
  write: (value: T) => boolean;
  patch: (partial: Partial<T>, defaults: T) => boolean;
  clear: () => void;
}

function isStorageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function createTypedStorage<T extends Record<string, unknown>>(
  key: string,
  schema: ZodType<T>
): TypedStorage<T> {
  const read = (): T | null => {
    if (!isStorageAvailable()) return null;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const validated = schema.safeParse(parsed);
      if (!validated.success) {
        log.warn('Discarded invalid persisted payload', {
          key,
          issues: validated.error.issues.map((i) => i.message),
        });
        window.localStorage.removeItem(key);
        return null;
      }
      return validated.data;
    } catch (error) {
      log.warn('Failed reading browser storage', { key, error });
      return null;
    }
  };

  const write = (value: T): boolean => {
    if (!isStorageAvailable()) return false;
    try {
      const validated = schema.safeParse(value);
      if (!validated.success) {
        log.warn('Refused to persist schema-invalid payload', { key });
        return false;
      }
      window.localStorage.setItem(key, JSON.stringify(validated.data));
      return true;
    } catch (error) {
      log.warn('Failed writing browser storage (quota or privacy mode)', { key, error });
      return false;
    }
  };

  const patch = (partial: Partial<T>, defaults: T): boolean => {
    const existing = read() ?? defaults;
    return write({ ...existing, ...partial });
  };

  const clear = (): void => {
    if (!isStorageAvailable()) return;
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      log.warn('Failed clearing browser storage', { key, error });
    }
  };

  return { read, write, patch, clear };
}
