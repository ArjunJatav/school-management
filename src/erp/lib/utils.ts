import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import dayjs from 'dayjs';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/**
 * Merges Tailwind class lists deterministically while resolving conflicting utilities.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats a numeric value using the Indian numbering system (lakhs/crores) in INR.
 * Guards against NaN and non-finite numbers so financial tables never display "₹NaN".
 */
export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '₹0';
  }
  const isNeg = amount < 0;
  const rounded = Math.abs(Math.round(amount));
  return `${isNeg ? '-' : ''}₹${INR_FORMATTER.format(rounded)}`;
}

/**
 * Formats an ISO date string or Date instance with safe fallback for invalid inputs.
 */
export function formatDate(date: string | Date | null | undefined, format = 'DD MMM YYYY'): string {
  if (!date) return '—';
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : String(date);
}

/**
 * Exports tabular data to RFC-4180 CSV with OWASP spreadsheet formula-injection neutralization
 * (neutralizes leading =, +, -, @, tab, and CR characters on string cells).
 */
export function exportToCsv(
  filename: string,
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[]
): void {
  const escapeCell = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined) return '';
    let str = String(value);
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // UTF-8 BOM ensures Excel on Windows displays ₹ and Devanagari/regional scripts cleanly.
  const csvBody = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * Generates a collision-resistant uppercase entity identifier using Web Crypto when available.
 */
export function uid(prefix: string): string {
  const cleanPrefix = prefix.trim().toUpperCase() || 'ID';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${cleanPrefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  }
  const fallback = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    .slice(-8)
    .toUpperCase();
  return `${cleanPrefix}-${fallback}`;
}

/**
 * Exhaustiveness guard for discriminated unions and switch statements.
 */
export function assertNever(value: never, context = 'Unexpected value'): never {
  throw new Error(`${context}: ${JSON.stringify(value)}`);
}
