import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, MailCheck, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  registerWithEmail,
  sendResetPasswordEmail,
  signInWithEmail,
  signInWithGoogleAccount,
} from '../lib/firebase';
import { trackAnalyticsEvent } from '../lib/botanicalApi';
import { evaluatePasswordStrength } from '../utils/validation';
import { FlowerLogo } from './FlowerLogo';

interface AuthModalProps {
  open: boolean;
  inlinePage?: boolean;
  onClose: () => void;
  onSuccess: (user: User, isNewRegistration?: boolean) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export function AuthModal({
  open,
  inlinePage = false,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open || inlinePage || loading) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, inlinePage, loading, onClose]);

  if (!open && !inlinePage) return null;

  const strength = evaluatePasswordStrength(password);

  const formatAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('operation-not-allowed')) {
      return 'Email/password sign-in is not enabled yet in Firebase Console. Use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method.';
    }
    if (raw.includes('invalid-credential') || raw.includes('wrong-password') || raw.includes('user-not-found')) {
      return 'Incorrect email or password. Please try again.';
    }
    if (raw.includes('too-many-requests')) {
      return 'Too many unsuccessful attempts. Please wait a few minutes or reset your password.';
    }
    if (raw.includes('email-already-in-use')) {
      return 'An account with this email already exists. Try signing in or resetting your password.';
    }
    if (raw.includes('weak-password')) {
      return 'Please choose a stronger password (at least 8 characters recommended).';
    }
    if (raw.includes('popup-closed-by-user')) {
      return 'Sign-in window was closed before completing.';
    }
    if (raw.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }
    return 'Authentication could not be completed. Please try again.';
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const user = await signInWithGoogleAccount();
      trackAnalyticsEvent({ eventType: 'login', label: 'google' });
      onSuccess(user, false);
      if (!inlinePage) onClose();
    } catch (err) {
      trackAnalyticsEvent({ eventType: 'login_failed', label: 'google_error' });
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendResetPasswordEmail(cleanEmail);
        setNotice(
          'If an account matches this email address, a secure password reset link has been sent.'
        );
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (mode === 'register' && !strength.valid) {
      setError(strength.hint);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const user = await registerWithEmail(name, cleanEmail, password);
        trackAnalyticsEvent({ eventType: 'registration', label: 'email' });
        setNotice(
          'Account created. Please check your inbox to verify your email address before submitting flowers or accessing curator features.'
        );
        onSuccess(user, true);
        if (!inlinePage) onClose();
      } else {
        const user = await signInWithEmail(cleanEmail, password);
        trackAnalyticsEvent({ eventType: 'login', label: 'email' });
        onSuccess(user, false);
        if (!inlinePage) onClose();
      }
    } catch (err) {
      trackAnalyticsEvent({
        eventType: 'login_failed',
        label: mode === 'register' ? 'register_failed' : 'email_login_failed',
      });
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const card = (
    <div className="w-full max-w-md bg-[#faf8f4] dark:bg-[#141a17] border border-[#e4dfd6] dark:border-[#28302b] p-7 space-y-5 relative">
      {!inlinePage && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 p-1.5 text-[#68706b] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 pb-1">
          <FlowerLogo size={24} />
          <span className="font-serif text-base font-semibold tracking-tight text-[#1a1d1b] dark:text-[#f1efe9]">
            Floraverse
          </span>
        </div>
        {inlinePage ? (
          <h1
            id="auth-modal-title"
            className="font-serif text-2xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]"
          >
            {mode === 'login'
              ? 'Sign in to Floraverse'
              : mode === 'register'
                ? 'Create an account'
                : 'Reset your password'}
          </h1>
        ) : (
          <h2
            id="auth-modal-title"
            className="font-serif text-2xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]"
          >
            {mode === 'login'
              ? 'Sign in to Floraverse'
              : mode === 'register'
                ? 'Create an account'
                : 'Reset your password'}
          </h2>
        )}
        <p className="text-xs text-[#68706b] dark:text-[#939d97]">
          {mode === 'reset'
            ? 'Enter your email address to receive a secure password reset link.'
            : 'Save specimens, submit sightings, upload 3D models, and manage your profile.'}
        </p>
      </div>

      {mode !== 'reset' && (
        <>
          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={loading}
            className="w-full h-11 px-4 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] dark:hover:bg-[#9bc0b0] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-[11px] text-[#68706b] dark:text-[#939d97]">
            <span className="flex-1 h-px bg-[#e4dfd6] dark:bg-[#28302b]" />
            <span>or use email</span>
            <span className="flex-1 h-px bg-[#e4dfd6] dark:bg-[#28302b]" />
          </div>
        </>
      )}

      <div className="grid grid-cols-3 border border-[#e4dfd6] dark:border-[#28302b]" role="tablist">
        {(
          [
            { id: 'login', label: 'Sign in' },
            { id: 'register', label: 'Register' },
            { id: 'reset', label: 'Reset' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => {
              setMode(tab.id);
              setError('');
              setNotice('');
            }}
            className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
              mode === tab.id
                ? 'bg-white dark:bg-[#1f2823] text-[#1a1d1b] dark:text-[#f1efe9]'
                : 'text-[#68706b] dark:text-[#939d97] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleEmailSubmit} className="space-y-4">
        {mode === 'register' && (
          <div className="space-y-1">
            <label htmlFor="auth-name" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Display name
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full h-10 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
            />
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="auth-email" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Email address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full h-10 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
          />
        </div>

        {mode !== 'reset' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Password
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError('');
                    setNotice('');
                  }}
                  className="text-[11px] text-[#1f4e3d] dark:text-[#79b89f] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 pl-3 pr-10 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#68706b] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {mode === 'register' && password.length > 0 && (
              <div className="space-y-1 pt-0.5">
                <div className="h-1.5 w-full bg-[#e4dfd6] dark:bg-[#242c27] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      strength.label === 'Strong'
                        ? 'bg-[#1f4e3d] dark:bg-[#79b89f] w-full'
                        : strength.label === 'Fair'
                          ? 'bg-[#b5872b] w-2/3'
                          : 'bg-[#9e332c] w-1/3'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[#68706b] dark:text-[#939d97]">
                  Strength: {strength.label} · {strength.hint}
                </p>
              </div>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-[#9e332c] dark:text-[#f0a59f] leading-relaxed">
            {error}
          </p>
        )}

        {notice && (
          <div
            role="status"
            className="border border-[#9bc0b0] dark:border-[#3d6b57] bg-[#eff6f2] dark:bg-[#16251f] p-3 flex items-start gap-2 text-xs text-[#183d30] dark:text-[#b6dfd0]"
          >
            <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 text-xs font-medium border border-[#1a1d1b] dark:border-[#c2c8c3] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1d2521] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {loading
            ? 'Please wait…'
            : mode === 'login'
              ? 'Sign in with email'
              : mode === 'register'
                ? 'Create account'
                : 'Send reset link'}
        </button>
      </form>
    </div>
  );

  if (inlinePage) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 flex items-center justify-center">
        {card}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {card}
    </div>
  );
}
