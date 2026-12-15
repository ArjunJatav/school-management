import React, { useState } from 'react';
import {
  CheckCircle2,
  DatabaseBackup,
  Download,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  BackupScheduleConfig,
  BackupSnapshot,
  EncryptionVaultStatus,
} from '../shared/types';
import { api, ApiError } from '../lib/api';

interface SecurityBackupsPanelProps {
  token: string;
  encryption: EncryptionVaultStatus | null;
  schedule: BackupScheduleConfig | null;
  backups: BackupSnapshot[];
  loading: boolean;
  canManageEncryption: boolean;
  canManageBackups: boolean;
  onRefresh: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SecurityBackupsPanel({
  token,
  encryption,
  schedule,
  backups,
  loading,
  canManageEncryption,
  canManageBackups,
  onRefresh,
}: SecurityBackupsPanelProps) {
  const [rotating, setRotating] = useState(false);
  const [runningBackup, setRunningBackup] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [restoringTarget, setRestoringTarget] = useState<BackupSnapshot | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [savingSchedule, setSavingSchedule] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRotateKey = async () => {
    setError(null);
    setNotice(null);
    setRotating(true);
    try {
      const updated = await api.rotateEncryptionKey(token);
      await onRefresh();
      setNotice(
        `Master DEK rotated to v${updated.activeKeyVersion}. Re-encrypted ${updated.totalEncryptedRecords} institutional records.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to rotate encryption key.');
    } finally {
      setRotating(false);
    }
  };

  const handleRunBackup = async () => {
    setError(null);
    setNotice(null);
    setRunningBackup(true);
    try {
      const { snapshot } = await api.runBackupNow(token);
      await onRefresh();
      setNotice(
        `Encrypted snapshot ${snapshot.id} (${formatBytes(snapshot.sizeBytes)}) created and SHA-256 verified.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create backup snapshot.');
    } finally {
      setRunningBackup(false);
    }
  };

  const handleScheduleChange = async (updates: {
    enabled?: boolean;
    utcHour?: number;
    utcMinute?: number;
    retentionDays?: 7 | 14 | 30 | 90;
  }) => {
    setError(null);
    setNotice(null);
    setSavingSchedule(true);
    try {
      await api.updateBackupSchedule(token, updates);
      await onRefresh();
      setNotice('Automated daily backup schedule updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update backup schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleVerify = async (snapshot: BackupSnapshot) => {
    setError(null);
    setNotice(null);
    setVerifyingId(snapshot.id);
    try {
      await api.verifyBackup(token, snapshot.id);
      await onRefresh();
      setNotice(
        `Integrity verified for ${snapshot.id}: SHA-256 checksum and AES-256-GCM authTag match.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Backup verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDownload = async (snapshot: BackupSnapshot) => {
    setError(null);
    try {
      await api.downloadBackupArchive(token, snapshot.id, snapshot.filename);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to download encrypted archive.');
    }
  };

  const handleRestore = async () => {
    if (!restoringTarget) return;
    setError(null);
    setNotice(null);
    setRestoring(true);
    try {
      const { restoredCounts } = await api.restoreBackup(token, restoringTarget.id);
      setRestoringTarget(null);
      await onRefresh();
      setNotice(
        `Restored ${restoredCounts.students} students and ${restoredCounts.staff} staff from ${restoringTarget.id}. A pre-restore safety snapshot was saved first.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Restore failed.');
      setRestoringTarget(null);
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-56 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="h-80 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between gap-4">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Encryption Vault & Key Rotation Section */}
      {canManageEncryption && encryption && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Cryptographic Vault &amp; Key Management
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All student guardian PII, faculty compensation records, and backup archives are
                encrypted at rest using authenticated AES-256-GCM envelopes
              </p>
            </div>
            <button
              type="button"
              disabled={rotating}
              onClick={handleRotateKey}
              className="h-9 px-4 inline-flex items-center gap-2 rounded-md bg-[#0F172A] text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 self-start md:self-auto whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{rotating ? 'Rotating & Re-encrypting…' : 'Rotate Master Encryption Key'}</span>
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Cipher &amp; KDF</p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {encryption.algorithm}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">{encryption.keyDerivation}</p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Active Key Version</p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                Version v{encryption.activeKeyVersion}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                {encryption.keyFingerprint}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Master Key Source</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {encryption.keySource === 'environment_secret'
                  ? 'Environment Secret'
                  : 'Runtime Ephemeral Key'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {encryption.keySource === 'environment_secret'
                  ? 'Loaded from VAULT_ENCRYPTION_KEY'
                  : 'Set VAULT_ENCRYPTION_KEY for persistent restart decryption'}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Encrypted Coverage</p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {encryption.totalEncryptedRecords} records · {encryption.encryptedBackupCount}{' '}
                archives
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {encryption.encryptedStudentCount} students / {encryption.encryptedStaffCount} staff
              </p>
            </div>
          </div>

          {/* Rotation History */}
          <div className="px-6 py-4">
            <p className="text-xs font-semibold text-slate-700 mb-3">Key Rotation Ledger</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-4">Key Version</th>
                    <th className="py-2 px-3">Fingerprint</th>
                    <th className="py-2 px-3">Rotated By</th>
                    <th className="py-2 px-3 text-right">Records Re-Encrypted</th>
                    <th className="py-2 pl-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {encryption.rotationHistory.slice(0, 6).map((item) => (
                    <tr key={item.version}>
                      <td className="py-2.5 pr-4 font-mono font-medium text-slate-900 tabular-nums">
                        v{item.version}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{item.fingerprint}</td>
                      <td className="py-2.5 px-3 text-slate-700">{item.rotatedBy}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800 tabular-nums">
                        {item.recordsReEncrypted}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(item.rotatedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Automated Daily Backup Scheduler & Archive Ledger */}
      {canManageBackups && schedule && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Daily Automated Encrypted Backups
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Scheduled UTC snapshots sealed with AES-256-GCM and SHA-256 integrity digests
              </p>
            </div>
            <button
              type="button"
              disabled={runningBackup}
              onClick={handleRunBackup}
              className="h-9 px-4 inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 self-start md:self-auto whitespace-nowrap"
            >
              <DatabaseBackup className="w-3.5 h-3.5" />
              <span>{runningBackup ? 'Creating Encrypted Backup…' : 'Run Backup Now'}</span>
            </button>
          </div>

          {/* Schedule Controls */}
          <div className="p-6 border-b border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-5 items-end bg-slate-50/50">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Daily Automation
              </label>
              <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  disabled={savingSchedule}
                  onClick={() => handleScheduleChange({ enabled: true })}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    schedule.enabled
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Enabled
                </button>
                <button
                  type="button"
                  disabled={savingSchedule}
                  onClick={() => handleScheduleChange({ enabled: false })}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    !schedule.enabled
                      ? 'bg-white text-amber-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Paused
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="backup-utc-hour"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Daily Window (UTC)
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="backup-utc-hour"
                  disabled={savingSchedule}
                  value={schedule.utcHour}
                  onChange={(e) => handleScheduleChange({ utcHour: Number(e.target.value) })}
                  className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-mono tabular-nums"
                >
                  {Array.from({ length: 24 }).map((_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')} hr
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Daily backup UTC minute"
                  disabled={savingSchedule}
                  value={schedule.utcMinute}
                  onChange={(e) => handleScheduleChange({ utcMinute: Number(e.target.value) })}
                  className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-mono tabular-nums"
                >
                  {[0, 15, 30, 45].map((m) => (
                    <option key={m} value={m}>
                      :{String(m).padStart(2, '0')} UTC
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="backup-retention"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Retention Window
              </label>
              <select
                id="backup-retention"
                disabled={savingSchedule}
                value={schedule.retentionDays}
                onChange={(e) =>
                  handleScheduleChange({
                    retentionDays: Number(e.target.value) as 7 | 14 | 30 | 90,
                  })
                }
                className="w-full h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
              >
                <option value={7}>7 days retention</option>
                <option value={14}>14 days retention</option>
                <option value={30}>30 days retention</option>
                <option value={90}>90 days retention</option>
              </select>
            </div>

            <div>
              <p className="text-xs text-slate-500">Next Automated Run</p>
              <p className="mt-1 font-mono text-xs font-medium text-slate-900 tabular-nums">
                {schedule.enabled
                  ? new Date(schedule.nextScheduledRunAt).toUTCString().replace('GMT', 'UTC')
                  : 'Scheduler paused'}
              </p>
            </div>
          </div>

          {/* Backups Ledger */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3">Snapshot</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Integrity &amp; Cipher</th>
                  <th className="py-3 px-3 text-right">Records</th>
                  <th className="py-3 px-3 text-right">Size</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {backups.map((bkp) => (
                  <tr key={bkp.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 pl-6 pr-3">
                      <p className="font-mono font-medium text-slate-900">{bkp.id}</p>
                      <p className="font-mono text-[11px] text-slate-500 truncate max-w-[220px]">
                        {bkp.filename}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap">
                      {bkp.type === 'automated_daily'
                        ? 'Daily Automated'
                        : bkp.type === 'pre_restore'
                        ? 'Pre-Restore Safety'
                        : 'Manual Snapshot'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <p
                        className={`font-medium flex items-center gap-1 ${
                          bkp.status === 'verified' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {bkp.status === 'verified' ? 'Verified' : 'Integrity Failed'} · v
                          {bkp.keyVersion}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        SHA256:{bkp.sha256Checksum.slice(0, 14)}…
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {bkp.recordCounts.students} stu / {bkp.recordCounts.staff} stf
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {formatBytes(bkp.sizeBytes)}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(bkp.createdAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={verifyingId === bkp.id}
                          onClick={() => handleVerify(bkp)}
                          title="Verify SHA-256 and AES-256-GCM decryption"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          {verifyingId === bkp.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          <span>Verify</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(bkp)}
                          title="Download encrypted .svbak archive"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Archive</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRestoringTarget(bkp)}
                          title="Restore school records from snapshot"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 text-amber-800 hover:bg-amber-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Restore Confirmation Modal */}
      {restoringTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Restore encrypted backup {restoringTarget.id}?
            </h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              This will decrypt <span className="font-mono">{restoringTarget.filename}</span> and
              replace live student records ({restoringTarget.recordCounts.students}), staff roster (
              {restoringTarget.recordCounts.staff}), and RBAC policies with this snapshot. A
              pre-restore safety backup of the current live state will be created automatically
              first.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoringTarget(null)}
                className="h-9 px-3.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={handleRestore}
                className="h-9 px-3.5 rounded-md bg-amber-600 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {restoring ? 'Restoring Vault…' : 'Confirm Restore'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
