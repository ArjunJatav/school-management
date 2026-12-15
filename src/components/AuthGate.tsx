import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import type { AuthBootstrapStatus, AuthSessionResponse } from '../shared/types';
import { api, ApiError } from '../lib/api';

interface AuthGateProps {
  bootstrap: AuthBootstrapStatus;
  onAuthenticated: (session: AuthSessionResponse) => void;
}

const CAMPUS_IMAGE_PATH = '/src/assets/images/campus_auth_hero_1797331664609.jpg';

export function AuthGate({ bootstrap, onAuthenticated }: AuthGateProps) {
  const [imageError, setImageError] = useState(false);

  // Setup state
  const [setupName, setSetupName] = useState('Dr. Arvind Sharma');
  const [setupEmail, setSetupEmail] = useState(
    bootstrap.suggestedSuperAdminEmail || 'superadmin@northbridge.edu'
  );
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [provisionSampleSchoolAdmin, setProvisionSampleSchoolAdmin] = useState(true);
  const [seedInstitutionalRecords, setSeedInstitutionalRecords] = useState(true);

  // Sign-in state
  const [loginEmail, setLoginEmail] = useState(
    bootstrap.suggestedSuperAdminEmail || 'superadmin@northbridge.edu'
  );
  const [loginPassword, setLoginPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (setupPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await api.setupSuperAdmin({
        name: setupName,
        email: setupEmail,
        password: setupPassword,
        provisionSampleSchoolAdmin,
        seedInstitutionalRecords,
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to initialize vault.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const session = await api.login(loginEmail, loginPassword);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Left institutional architectural column */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#0F172A] overflow-hidden flex-col justify-between p-12 text-white">
        {!imageError ? (
          <img
            src={CAMPUS_IMAGE_PATH}
            alt="Northbridge Academy limestone and glass administration hall"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F172A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/90 via-[#0F172A]/45 to-[#0F172A]/35" />

        <div className="relative z-10">
          <p className="font-display text-xl font-semibold tracking-tight text-white">
            ScholaVault
          </p>
          <p className="mt-1 text-sm text-slate-300">
            Multi-School Super Admin &amp; School Admin Governance Platform
          </p>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1
            className="font-display text-3xl xl:text-4xl font-semibold leading-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            One Super Admin control plane. Dedicated full control for every school.
          </h1>
          <p className="text-sm leading-relaxed text-slate-200">
            Super Admins oversee all schools, students (LKG–Class 12 across all streams), teachers,
            RBAC, encryption keys, and daily backups. Each School Admin manages 100% of their own
            school&apos;s students, teachers, and payroll with strict server-side tenant isolation.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <p className="font-mono text-lg font-medium text-white tabular-nums">AES-256</p>
              <p className="mt-1 text-xs text-slate-300">GCM field encryption</p>
            </div>
            <div>
              <p className="font-mono text-lg font-medium text-white tabular-nums">Isolated</p>
              <p className="mt-1 text-xs text-slate-300">Per-school admin scope</p>
            </div>
            <div>
              <p className="font-mono text-lg font-medium text-white tabular-nums">Daily UTC</p>
              <p className="mt-1 text-xs text-slate-300">Verified backup archives</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right authentication / first-run vault setup column */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8">
          <div className="mb-8">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span>ScholaVault</span>
              <span aria-hidden="true">/</span>
              <span>{bootstrap.initialized ? 'Portal Sign In' : 'Initial Vault Setup'}</span>
            </div>
            <h2
              className="mt-3 font-display text-2xl font-semibold tracking-tight text-slate-900"
              style={{ textWrap: 'balance' }}
            >
              {bootstrap.initialized
                ? 'Sign in to institutional console'
                : 'Claim Super Admin vault access'}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {bootstrap.initialized
                ? 'Authenticate with your assigned institutional account. Permissions are enforced server-side according to your role.'
                : 'Create the primary Super Admin credential to initialize the encrypted school database and daily backup scheduler.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {!bootstrap.initialized ? (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="setup-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Super Admin Full Name
                </label>
                <input
                  id="setup-name"
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Super Admin Email
                </label>
                <input
                  id="setup-email"
                  type="email"
                  required
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Master Password (min. 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Choose a strong password"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-confirm"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="setup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div className="pt-2 space-y-2.5 border-t border-slate-200">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={provisionSampleSchoolAdmin}
                    onChange={(e) => setProvisionSampleSchoolAdmin(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    Provision dedicated School Admin accounts for all 3 sample schools (Northbridge,
                    Green Valley, St. Xavier&apos;s) plus Dept Head &amp; Auditor (uses this setup
                    password so you can test Super Admin vs School Admin access).
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedInstitutionalRecords}
                    onChange={(e) => setSeedInstitutionalRecords(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    Populate 3 onboarded schools with encrypted data (20 students from LKG to Class
                    12 across all streams, plus 10 teachers &amp; staff).
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting ? 'Initializing Encrypted Vault…' : 'Initialize Super Admin Vault'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Institutional Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                {submitting ? 'Verifying Credentials…' : 'Sign In'}
              </button>

              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Quick fill Super Admin or School Admin email
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Super Admin (All Schools)', email: 'superadmin@northbridge.edu' },
                    { label: 'Northbridge Admin', email: 'admin@northbridge.edu' },
                    { label: 'Green Valley Admin', email: 'admin@greenvalley.edu' },
                    { label: "St. Xavier's Admin", email: 'admin@stxaviers.edu' },
                  ].map((item) => (
                    <button
                      key={item.email}
                      type="button"
                      onClick={() => setLoginEmail(item.email)}
                      className="h-9 px-3 rounded-md border border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors truncate"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
