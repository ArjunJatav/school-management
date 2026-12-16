import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import type { UserRole } from '../../types';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { Button, FieldError, FieldLabel, Input, Select } from '../ui';

const loginSchema = z.object({
  email: z.string().email('Enter a valid school or platform email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  role: z.enum(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT']),
  schoolId: z.string().optional(),
});

const forgotSchema = z.object({
  email: z.string().email('Enter your registered institutional email.'),
});

const resetSchema = z
  .object({
    password: z.string().min(8, 'New password must be at least 8 characters.'),
    confirmPassword: z.string().min(8, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type LoginFormValues = z.infer<typeof loginSchema>;
type ForgotFormValues = z.infer<typeof forgotSchema>;
type ResetFormValues = z.infer<typeof resetSchema>;

type AuthStep = 'login' | 'forgot' | 'otp' | 'reset';

const CAMPUS_HERO = '/src/assets/images/campus_auth_hero_1797331664609.jpg';

const ROLE_OPTIONS: { role: UserRole; label: string; email: string; desc: string }[] = [
  {
    role: 'SUPER_ADMIN',
    label: 'Super Admin',
    email: 'superadmin@bharated.in',
    desc: 'Platform SaaS owner across all Indian states & boards',
  },
  {
    role: 'SCHOOL_ADMIN',
    label: 'School Admin',
    email: 'admin@dpa-delhi.edu.in',
    desc: 'Complete school operations, admissions, academics & modules',
  },
  {
    role: 'PRINCIPAL',
    label: 'Principal',
    email: 'principal@dpa-delhi.edu.in',
    desc: 'Academic supervision, teacher performance & approvals',
  },
  {
    role: 'ACCOUNTANT',
    label: 'Accountant',
    email: 'accounts@dpa-delhi.edu.in',
    desc: 'Fee structures, collections, receipts, expenses & reports',
  },
];

export function AuthFlow() {
  const { schools, loginAsRole } = useErpShallow((s) => ({
    schools: s.schools,
    loginAsRole: s.loginAsRole,
  }));
  const activeSchools = schools.filter((s) => s.status === 'Active');

  const [step, setStep] = useState<AuthStep>('login');
  const [imgError, setImgError] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['4', '8', '2', '9', '1', '0']);
  const [otpPurpose, setOtpPurpose] = useState<'login' | 'reset'>('reset');
  const [pendingLogin, setPendingLogin] = useState<LoginFormValues | null>(null);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'admin@dpa-delhi.edu.in',
      password: 'demo-password',
      role: 'SCHOOL_ADMIN',
      schoolId: activeSchools[0]?.id || 'SCH-001',
    },
  });

  const forgotForm = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: 'admin@dpa-delhi.edu.in' },
  });

  const resetForm = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const selectedRole = loginForm.watch('role');

  const handleSelectQuickRole = (role: UserRole, email: string) => {
    loginForm.setValue('role', role);
    loginForm.setValue('email', email);
    loginForm.setValue('password', 'demo-password');
    if (role !== 'SUPER_ADMIN' && !loginForm.getValues('schoolId')) {
      loginForm.setValue('schoolId', activeSchools[0]?.id || 'SCH-001');
    }
  };

  const onLoginSubmit = (values: LoginFormValues) => {
    setPendingLogin(values);
    setRecoveryEmail(values.email);
    setOtpPurpose('login');
    toast.info('Demo Mode: Enter any 6-digit OTP (pre-filled) to verify role login.');
    setStep('otp');
  };

  const onForgotSubmit = (values: ForgotFormValues) => {
    setRecoveryEmail(values.email);
    setOtpPurpose('reset');
    toast.info(`Demo OTP dispatched to ${values.email} (use pre-filled code 482910).`);
    setStep('otp');
  };

  const onVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 6) {
      toast.error('Please enter all 6 OTP digits.');
      return;
    }
    if (otpPurpose === 'login' && pendingLogin) {
      loginAsRole(
        pendingLogin.role,
        pendingLogin.role === 'SUPER_ADMIN' ? undefined : pendingLogin.schoolId,
        pendingLogin.email
      );
      toast.success(`Signed in as ${pendingLogin.role.replace('_', ' ')}`);
    } else {
      toast.success('OTP verified. Set your new password below.');
      setStep('reset');
    }
  };

  const onResetSubmit = () => {
    toast.success('Password updated in demo session. You can now sign in.');
    setStep('login');
  };

  return (
    <div className="glass-ui glass-app-background min-h-screen w-full grid grid-cols-1 lg:grid-cols-12">
      {/* Left Institutional Showcase Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#0F172A] overflow-hidden flex-col justify-between p-12 text-white">
        {!imgError ? (
          <img
            src={CAMPUS_HERO}
            alt="Modern Indian school campus architecture"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-indigo-950 to-[#0F172A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/95 via-[#0F172A]/55 to-[#0F172A]/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-[#4F46E5] flex items-center justify-center font-display font-bold text-white text-sm">
            BE
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-tight text-white">
              BharatEd School ERP
            </p>
            <p className="text-xs text-slate-300">India-Wide Multi-Tenant Education SaaS</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1
            className="font-display text-3xl xl:text-4xl font-semibold leading-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            One unified ERP built for every Indian board, state, and school.
          </h1>
          <p className="text-sm leading-relaxed text-slate-200">
            Configurable Board Engine supporting CBSE, ICSE/CISCE, IB, Cambridge/IGCSE, RBSE,
            Maharashtra, UP, Tamil Nadu, Karnataka, Gujarat, Kerala, and West Bengal state boards—
            across all 16 institutional modules.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">13+ Boards</p>
              <p className="mt-1 text-xs text-slate-300">Configurable rules engine</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">16 Modules</p>
              <p className="mt-1 text-xs text-slate-300">Academics to Finance</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">4 Portals</p>
              <p className="mt-1 text-xs text-slate-300">Strict role isolation</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Workspace */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="glass-panel glass-frosted w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-7 sm:p-8">
          <div className="mb-6">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>BharatEd ERP</span>
              <span aria-hidden="true">/</span>
              <span>
                {step === 'login'
                  ? 'Role-Based Sign In'
                  : step === 'forgot'
                  ? 'Password Recovery'
                  : step === 'otp'
                  ? 'OTP Verification'
                  : 'Reset Password'}
              </span>
            </div>
            <h2
              className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {step === 'login' && 'Sign in to School ERP'}
              {step === 'forgot' && 'Forgot your password?'}
              {step === 'otp' && 'Verify 6-digit OTP'}
              {step === 'reset' && 'Set a new password'}
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {step === 'login' &&
                'Select your role and school tenant to explore the multi-tenant ERP frontend.'}
              {step === 'forgot' &&
                'Enter your registered institutional email to receive a demo verification code.'}
              {step === 'otp' &&
                `Enter the 6-digit verification code sent to ${recoveryEmail} (Demo code: 482910).`}
              {step === 'reset' && 'Choose a strong password for your institutional portal account.'}
            </p>
          </div>

          {step === 'login' && (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
              {/* Role Quick Selector */}
              <div>
                <FieldLabel>Select Portal Role</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {ROLE_OPTIONS.map((opt) => {
                    const active = selectedRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => handleSelectQuickRole(opt.role, opt.email)}
                        className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#4F46E5] bg-indigo-50/70 dark:bg-indigo-950/40 text-[#4F46E5] dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="text-[11px] opacity-75 truncate mt-0.5">{opt.email}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedRole !== 'SUPER_ADMIN' && (
                <div>
                  <FieldLabel htmlFor="login-school" required>
                    Select School Tenant
                  </FieldLabel>
                  <Select id="login-school" {...loginForm.register('schoolId')}>
                    {activeSchools.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.name} ({sch.boardName} · {sch.city})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div>
                <FieldLabel htmlFor="login-email" required>
                  Institutional Email
                </FieldLabel>
                <Input id="login-email" type="email" {...loginForm.register('email')} />
                <FieldError message={loginForm.formState.errors.email?.message} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Password <span className="text-[#DC2626]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setStep('forgot')}
                    className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPwd ? 'text' : 'password'}
                    className="pr-10"
                    {...loginForm.register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <FieldError message={loginForm.formState.errors.password?.message} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <Button type="submit" size="lg" className="w-full">
                  <Lock className="w-4 h-4" />
                  <span>Continue with OTP</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    const vals = loginForm.getValues();
                    loginAsRole(
                      vals.role,
                      vals.role === 'SUPER_ADMIN' ? undefined : vals.schoolId,
                      vals.email
                    );
                    toast.success(`Entered ${vals.role.replace('_', ' ')} Workspace`);
                  }}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Instant Demo Login</span>
                </Button>
              </div>
            </form>
          )}

          {step === 'forgot' && (
            <form onSubmit={forgotForm.handleSubmit(onForgotSubmit)} className="space-y-4">
              <div>
                <FieldLabel htmlFor="forgot-email" required>
                  Registered Email
                </FieldLabel>
                <Input id="forgot-email" type="email" {...forgotForm.register('email')} />
                <FieldError message={forgotForm.formState.errors.email?.message} />
              </div>
              <Button type="submit" size="lg" className="w-full">
                <KeyRound className="w-4 h-4" />
                <span>Send Verification OTP</span>
              </Button>
              <button
                type="button"
                onClick={() => setStep('login')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to sign in</span>
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={onVerifyOtp} className="space-y-5">
              <div className="grid grid-cols-6 gap-2">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    aria-label={`OTP digit ${idx + 1}`}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(-1);
                      const next = [...otpDigits];
                      next[idx] = val;
                      setOtpDigits(next);
                    }}
                    className="h-11 text-center font-mono text-base font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                  />
                ))}
              </div>
              <Button type="submit" size="lg" className="w-full">
                <CheckCircle2 className="w-4 h-4" />
                <span>Verify &amp; Proceed</span>
              </Button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setStep('login')}
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => toast.info('Demo Mode: Resent code 482910.')}
                  className="font-medium text-[#4F46E5] hover:underline cursor-pointer"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={resetForm.handleSubmit(onResetSubmit)} className="space-y-4">
              <div>
                <FieldLabel htmlFor="new-pass" required>
                  New Password
                </FieldLabel>
                <Input id="new-pass" type="password" {...resetForm.register('password')} />
                <FieldError message={resetForm.formState.errors.password?.message} />
              </div>
              <div>
                <FieldLabel htmlFor="confirm-pass" required>
                  Confirm Password
                </FieldLabel>
                <Input
                  id="confirm-pass"
                  type="password"
                  {...resetForm.register('confirmPassword')}
                />
                <FieldError message={resetForm.formState.errors.confirmPassword?.message} />
              </div>
              <Button type="submit" size="lg" className="w-full">
                <span>Save New Password</span>
              </Button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>{schools.length} Indian schools loaded</span>
            </span>
            <span>Frontend SaaS Prototype</span>
          </div>
        </div>
      </div>
    </div>
  );
}
