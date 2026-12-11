import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RotateCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { AuthSession } from '../types';
import heroPrintingBg from '../assets/images/hero_printing_shop_bg_1795055409918.jpg';

const LOGO_URL = '/assets/aistudio/913886386_1293191609634206_6408442170834510884_n_8323c2a7.jpg';

interface LoginPageProps {
  onLoginSuccess: (session: AuthSession) => void;
  onBackToLanding?: () => void;
}

export function LoginPage({ onLoginSuccess, onBackToLanding }: LoginPageProps) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationStep, setRegistrationStep] = useState<'DETAILS' | 'OTP'>('DETAILS');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<'EMAIL' | 'LOCAL_PREVIEW' | null>(null);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  async function requestRegistrationOtp() {
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError('Enter your full name, a valid email, and a password (min. 6 characters).');
      return;
    }

    setSubmitting(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await fetch('/api/auth/register/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to send verification code.');

      setDeliveryMode(data.deliveryMode || 'EMAIL');
      setPreviewOtp(data.previewOtp || null);
      setOtpCode('');
      setRegistrationStep('OTP');
      setResendCooldown(30);
      setInfoMsg(
        data.deliveryMode === 'EMAIL'
          ? `A 6-digit verification code was sent to ${data.email}.`
          : `Local verification code generated for ${data.email}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isRegistering) {
      if (registrationStep === 'DETAILS') {
        await requestRegistrationOtp();
        return;
      }

      const cleanOtp = otpCode.replace(/\D/g, '');
      if (cleanOtp.length !== 6) {
        setError('Please enter the 6-digit verification code.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/auth/register/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            otp: cleanOtp,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to verify code.');
        onLoginSuccess({ token: data.token, user: data.user });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to verify code.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid email or password.');
      onLoginSuccess({ token: data.token, user: data.user });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-[#FBF9F5] text-slate-900">
      <img
        src={heroPrintingBg}
        alt="Hannah Printing Shop studio background"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#FBF9F5]/85 via-[#FBF9F5]/80 to-[#FBF9F5]/95"
      />

      {/* Top Header */}
      <header className="relative z-10 w-full px-6 py-5 sm:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="flex items-center gap-3 text-left"
          >
            <img
              src={LOGO_URL}
              alt="Hannah Enterprises logo"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-full border border-slate-200 object-cover"
            />
            <div>
              <p className="font-serif text-xl font-bold leading-none tracking-tight text-[#1E293B]">
                hannah
              </p>
              <p className="mt-1 text-[10px] font-medium tracking-[0.2em] text-slate-500 uppercase">
                PRINTING SHOP
              </p>
            </div>
          </button>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-xs font-medium text-slate-600 whitespace-nowrap">
              Sorsogon, Philippines
            </span>
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B85732] hover:underline whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Centered Hero + Simple Sign-In Card */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pb-16 pt-4 sm:px-6">
        <div className="w-full max-w-2xl text-center">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#B85732] uppercase">
            WELCOME TO HANNAH PRINTING SHOP
          </p>

          <h1 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-[#1E293B] sm:text-5xl [text-wrap:balance]">
            One sign-in for{' '}
            <span className="italic font-medium text-[#C8643B]">everyone.</span>
          </h1>

          <p className="mx-auto mt-3.5 max-w-xl text-sm text-slate-600 sm:text-base">
            Customers, staff, and admins all use the same secure sign-in. Your approved account determines your access.
          </p>
        </div>

        {/* Account Card */}
        <div className="mt-8 w-full max-w-[480px] rounded-2xl border border-slate-200/80 bg-white p-8 shadow-sm sm:p-9">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FCECE4] text-[#C8643B]">
            <ShieldCheck className="h-5 w-5" />
          </div>

          <h2 className="mt-5 font-serif text-2xl font-semibold tracking-tight text-[#1E293B]">
            {isRegistering
              ? registrationStep === 'OTP'
                ? 'Verify your email'
                : 'Create customer account'
              : 'Your shop account'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {isRegistering
              ? registrationStep === 'OTP'
                ? `Enter the 6-digit OTP code for ${email.trim().toLowerCase()} to complete registration.`
                : 'Sign up as a customer. We will verify your email with a 6-digit OTP code.'
              : 'Sign in with your account email and password below.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div className="space-y-1">
                <p>{infoMsg}</p>
                {deliveryMode === 'LOCAL_PREVIEW' && previewOtp && (
                  <p className="text-[11px] text-emerald-800">
                    SMTP is not configured on localhost. Local test OTP:{' '}
                    <strong className="font-mono text-sm tracking-widest text-slate-900">
                      {previewOtp}
                    </strong>
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isRegistering && registrationStep === 'OTP' ? (
              <div>
                <label htmlFor="auth-otp" className="block text-xs font-medium text-slate-700">
                  6-Digit Verification Code (OTP)
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-9 pr-4 text-center font-mono text-lg font-semibold tracking-[0.4em] text-slate-900 placeholder:text-slate-300 focus:border-[#C8643B] focus:outline-none focus:ring-2 focus:ring-[#C8643B]/20"
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setRegistrationStep('DETAILS');
                      setOtpCode('');
                      setError(null);
                      setInfoMsg(null);
                    }}
                    className="font-medium text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Change email or details
                  </button>

                  <button
                    type="button"
                    disabled={submitting || resendCooldown > 0}
                    onClick={requestRegistrationOtp}
                    className="inline-flex items-center gap-1 font-semibold text-[#B85732] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCw className="h-3 w-3" />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {isRegistering && (
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <div className="relative mt-1.5">
                      <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Juan Dela Cruz"
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C8643B] focus:outline-none focus:ring-2 focus:ring-[#C8643B]/20"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700">
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@hannahprint.ph"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C8643B] focus:outline-none focus:ring-2 focus:ring-[#C8643B]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isRegistering ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isRegistering ? 'At least 6 characters' : 'Enter password'}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C8643B] focus:outline-none focus:ring-2 focus:ring-[#C8643B]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E293B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F172A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? isRegistering
                  ? registrationStep === 'OTP'
                    ? 'Verifying code...'
                    : 'Sending verification code...'
                  : 'Signing in...'
                : isRegistering
                ? registrationStep === 'OTP'
                  ? 'Verify & Create Account'
                  : 'Send Verification Code'
                : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setIsRegistering((v) => !v);
                setRegistrationStep('DETAILS');
                setOtpCode('');
                setPreviewOtp(null);
                setDeliveryMode(null);
                setError(null);
                setInfoMsg(null);
              }}
              className="text-xs font-semibold text-[#B85732] hover:text-[#9A4322] hover:underline"
            >
              {isRegistering ? 'Already have an account? Sign in' : 'Create an account'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
