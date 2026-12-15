import React, { useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { AuditLogEntry } from '../shared/types';

interface AuditLogViewerProps {
  logs: AuditLogEntry[];
  loading: boolean;
  showSchoolColumn?: boolean;
  onRefresh: () => Promise<void>;
}

const CATEGORIES = [
  'ALL',
  'AUTH',
  'SCHOOLS',
  'STUDENTS',
  'STAFF',
  'RBAC',
  'ENCRYPTION',
  'BACKUP',
  'SECURITY',
] as const;

export function AuditLogViewer({
  logs,
  loading,
  showSchoolColumn = false,
  onRefresh,
}: AuditLogViewerProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('ALL');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (category !== 'ALL' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.schoolName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [logs, category, search]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, action, target, or detail…"
              aria-label="Search audit logs"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-slate-300 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? 'All Events' : cat.charAt(0) + cat.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 self-start lg:self-auto whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Trail</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium text-slate-700 tabular-nums">
            {filtered.length} immutable audit records
          </span>
          <span>Every PII decryption, RBAC update, key rotation, and backup run is logged</span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-9 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No audit events match the active filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Timestamp</th>
                  {showSchoolColumn && <th className="py-3 px-3">School Scope</th>}
                  <th className="py-3 px-3">Actor</th>
                  <th className="py-3 px-3">Event &amp; Category</th>
                  <th className="py-3 px-3">Target</th>
                  <th className="py-3 px-3">Outcome</th>
                  <th className="py-3 pl-3 pr-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pl-5 pr-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    {showSchoolColumn && (
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                        {log.schoolName}
                      </td>
                    )}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{log.actorName}</p>
                      <p className="text-[11px] text-slate-500">{log.actorRole}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-mono font-medium text-slate-800">{log.action}</p>
                      <p className="text-[11px] text-slate-500">{log.category}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{log.target}</td>
                    <td
                      className={`py-3 px-3 font-medium whitespace-nowrap ${
                        log.outcome === 'SUCCESS'
                          ? 'text-emerald-700'
                          : log.outcome === 'DENIED'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {log.outcome}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-slate-600 max-w-md">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
