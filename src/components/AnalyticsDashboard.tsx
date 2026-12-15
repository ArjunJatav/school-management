import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { AnalyticsSummary, Permission, Role } from '../shared/types';

interface AnalyticsDashboardProps {
  analytics: AnalyticsSummary | null;
  loading: boolean;
  role: Role;
  permissions: Permission[];
  onNavigate: (tab: string) => void;
  onSelectSchool?: (schoolId: string | null) => void;
}

export function AnalyticsDashboard({
  analytics,
  loading,
  role,
  permissions,
  onNavigate,
  onSelectSchool,
}: AnalyticsDashboardProps) {
  const [chartMetric, setChartMetric] = useState<'attendance' | 'enrollment'>('attendance');
  const [breakdownTab, setBreakdownTab] = useState<'streams' | 'classes'>('streams');

  const isSuperAdmin = role === 'SUPER_ADMIN';
  const canManageEncryption = permissions.includes('manage_encryption');
  const canManageBackups = permissions.includes('manage_backups');

  const tuitionTotal = useMemo(() => {
    if (!analytics) return 1;
    return Math.max(
      1,
      analytics.tuitionBreakdown.reduce((sum, item) => sum + item.count, 0)
    );
  }, [analytics]);

  if (loading || !analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 bg-white border border-slate-200 rounded-lg p-5 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 h-80 bg-white border border-slate-200 rounded-lg animate-pulse" />
          <div className="xl:col-span-4 h-80 bg-white border border-slate-200 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  const { kpis, securityPosture } = analytics;
  const formattedLastBackup = securityPosture.lastBackupAt
    ? new Date(securityPosture.lastBackupAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Pending';

  return (
    <div className="space-y-6">
      {/* Scope Context Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {isSuperAdmin ? 'Super Admin Data Scope' : 'Assigned School Scope'}
          </p>
          <p className="font-display text-lg font-semibold text-slate-900">
            {analytics.scopeLabel}
          </p>
        </div>
        {isSuperAdmin && analytics.schoolBreakdown.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('schools')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] self-start sm:self-auto whitespace-nowrap"
          >
            <span>Manage All {analytics.schoolCount} Schools</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Primary Institutional KPI Strip */}
      <section aria-label="Key school metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Enrolled Students</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {kpis.totalStudents}
            </p>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              {kpis.activeStudents} active · {kpis.honorRollRate}% honor roll (GPA ≥ 3.7)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Faculty &amp; Staff</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {kpis.totalStaff}
            </p>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              {kpis.activeStaff} active · {kpis.studentFacultyRatio}:1 student-faculty ratio
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Average Attendance</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {kpis.avgAttendance.toFixed(1)}%
            </p>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              Mean GPA {kpis.avgGpa.toFixed(2)} · Target ≥ 95.0%
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Tuition &amp; Aid Standing</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {kpis.tuitionCollectedRate}%
            </p>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              Paid or scholarship · {100 - kpis.tuitionCollectedRate}% pending review
            </p>
          </div>
        </div>
      </section>

      {/* Super Admin Security & Backup Posture Row */}
      {(isSuperAdmin || canManageEncryption || canManageBackups) && (
        <section
          aria-label="Encryption and backup posture"
          className="bg-white border border-slate-200 rounded-lg p-5"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Super Admin Security &amp; Continuity Posture
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live cryptographic vault status, automated daily backups, and RBAC enforcement
              </p>
            </div>
            <div className="flex items-center gap-4">
              {canManageBackups && (
                <button
                  type="button"
                  onClick={() => onNavigate('security-backups')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                >
                  <span>Manage Encryption &amp; Backups</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {permissions.includes('manage_rbac') && (
                <button
                  type="button"
                  onClick={() => onNavigate('rbac')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                >
                  <span>RBAC Matrix</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
            <div>
              <p className="text-xs text-slate-500">Encrypted Records</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {securityPosture.encryptedRecords}
              </p>
              <p className="mt-0.5 text-xs text-emerald-700">
                AES-256-GCM · Key v{securityPosture.activeKeyVersion}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Daily Automated Backups</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {securityPosture.backupCount} verified
              </p>
              <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                {securityPosture.dailyBackupEnabled ? 'Active' : 'Paused'} · Last {formattedLastBackup}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Blocked Access Attempts</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {securityPosture.recentDeniedAttempts}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Server RBAC policy denials logged
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Audit Ledger Entries</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {securityPosture.auditEventCount}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Tamper-tracked institutional events
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Super Admin All Schools Comparative Overview */}
      {isSuperAdmin && analytics.schoolBreakdown.length > 0 && (
        <section
          aria-label="All schools comparative overview"
          className="bg-white border border-slate-200 rounded-lg overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                All Schools Performance &amp; Enrollment Overview
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare every school on the panel or drill directly into an individual school&apos;s
                students, teachers, and records
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schools')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap self-start sm:self-auto"
            >
              <span>Schools Directory</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3">School</th>
                  <th className="py-3 px-3">Board &amp; City</th>
                  <th className="py-3 px-3 text-right">Students</th>
                  <th className="py-3 px-3 text-right">Teachers &amp; Staff</th>
                  <th className="py-3 px-3 text-right">Avg Attendance</th>
                  <th className="py-3 px-3 text-right">Avg GPA</th>
                  <th className="py-3 px-3 text-right">Tuition %</th>
                  <th className="py-3 pl-3 pr-6 text-right">Drill Down</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {analytics.schoolBreakdown.map((item) => (
                  <tr key={item.schoolId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pl-6 pr-3">
                      <p className="font-medium text-slate-900">{item.schoolName}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {item.schoolCode} ·{' '}
                        <span
                          className={
                            item.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {item.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {item.board} · {item.city}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                      {item.students}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {item.staff}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      <span
                        className={
                          item.avgAttendance >= 95
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-800'
                        }
                      >
                        {item.students > 0 ? `${item.avgAttendance.toFixed(1)}%` : '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {item.students > 0 ? item.avgGpa.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {item.students > 0 ? `${item.tuitionCollectedRate}%` : '—'}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                      {onSelectSchool && (
                        <button
                          type="button"
                          onClick={() => onSelectSchool(item.schoolId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
                        >
                          <span>Open School</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Charts Grid Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Academic Term Trajectory
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Six-month institutional attendance percentage and enrolled cohort volume
              </p>
            </div>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md self-start">
              <button
                type="button"
                onClick={() => setChartMetric('attendance')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  chartMetric === 'attendance'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Attendance %
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('enrollment')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  chartMetric === 'enrollment'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enrollment Count
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.monthlyTrends}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={chartMetric === 'attendance' ? [82, 100] : [0, 'auto']}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (chartMetric === 'attendance' ? `${v}%` : `${v}`)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                  formatter={(value) => {
                    const num = value ?? 0;
                    return chartMetric === 'attendance'
                      ? [`${num}%`, 'Attendance']
                      : [String(num), 'Students'];
                  }}
                />
                {chartMetric === 'attendance' && (
                  <ReferenceLine
                    y={95}
                    stroke="#16A34A"
                    strokeDasharray="4 4"
                    label={{
                      value: '95% Benchmark',
                      position: 'insideTopRight',
                      fill: '#15803D',
                      fontSize: 11,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey={chartMetric}
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="url(#trendFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tuition & Cohort Summary */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Tuition &amp; Financial Aid Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution across active and archived student accounts
            </p>

            <div className="mt-6 space-y-5">
              {analytics.tuitionBreakdown.map((item) => {
                const pct = Math.round((item.count / tuitionTotal) * 100);
                const barColor =
                  item.status === 'Paid'
                    ? 'bg-[#1D4ED8]'
                    : item.status === 'Scholarship'
                    ? 'bg-emerald-600'
                    : 'bg-amber-600';
                return (
                  <div key={item.status}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-slate-800">{item.status}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {item.count} students · {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500">Full student roster &amp; billing</span>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
            >
              <span>Open Students</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Charts Grid Row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Departmental Staffing &amp; Class Load
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Faculty headcount versus weekly assigned classes per academic division
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              View Staff
            </button>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.departmentStats}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="department"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="staffCount" name="Staff Members" fill="#0F172A" radius={[3, 3, 0, 0]} />
                <Bar
                  dataKey="classesCount"
                  name="Classes Assigned"
                  fill="#1D4ED8"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                LKG–Class 12 &amp; Stream Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cohort size, average GPA, and attendance across all classes and streams
              </p>
            </div>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md self-start">
              <button
                type="button"
                onClick={() => setBreakdownTab('streams')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  breakdownTab === 'streams'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                By Stream
              </button>
              <button
                type="button"
                onClick={() => setBreakdownTab('classes')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  breakdownTab === 'classes'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                LKG–Class 12
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-60 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">
                    {breakdownTab === 'streams' ? 'Academic Stream' : 'Class'}
                  </th>
                  <th className="py-2.5 px-3 text-right">Students</th>
                  <th className="py-2.5 px-3 text-right">Avg GPA</th>
                  <th className="py-2.5 pl-3 text-right">Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {(breakdownTab === 'streams'
                  ? analytics.streamDistribution.map((s) => ({
                      label: s.stream,
                      students: s.students,
                      avgGpa: s.avgGpa,
                      avgAttendance: s.avgAttendance,
                    }))
                  : analytics.gradeDistribution.map((g) => ({
                      label: g.grade,
                      students: g.students,
                      avgGpa: g.avgGpa,
                      avgAttendance: g.avgAttendance,
                    }))
                ).map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{row.label}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {row.students}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-900 tabular-nums">
                      {row.students > 0 ? row.avgGpa.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums">
                      {row.students > 0 ? (
                        <span
                          className={
                            row.avgAttendance >= 95
                              ? 'text-emerald-700 font-medium'
                              : row.avgAttendance >= 90
                              ? 'text-slate-700'
                              : 'text-amber-700 font-medium'
                          }
                        >
                          {row.avgAttendance.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
