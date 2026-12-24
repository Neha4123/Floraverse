import { ShieldAlert, Lock, MailWarning, ArrowLeft } from 'lucide-react';

interface AccessDeniedViewProps {
  reason: 'unauthenticated' | 'unverified' | 'suspended' | 'forbidden';
  userEmail?: string | null;
  onOpenAuth: () => void;
  onGoHome: () => void;
  onResendVerification?: () => void;
  onRefreshSession?: () => void;
}

export function AccessDeniedView({
  reason,
  userEmail,
  onOpenAuth,
  onGoHome,
  onResendVerification,
  onRefreshSession,
}: AccessDeniedViewProps) {
  const copy = {
    unauthenticated: {
      eyebrow: 'Authentication Required · /admin',
      title: 'Administrator sign-in required',
      body: 'This area is restricted to verified Floraverse administrators. Sign in with an authorized account to continue, or return to the public botanical encyclopedia.',
      icon: Lock,
    },
    unverified: {
      eyebrow: 'Email Verification Required · /admin',
      title: 'Verify your email address first',
      body: `We need to confirm ownership of ${userEmail || 'your email address'} before granting access to administrative controls. Open the verification link in your inbox, then refresh your session.`,
      icon: MailWarning,
    },
    suspended: {
      eyebrow: 'Account Restricted · /admin',
      title: 'Account currently suspended',
      body: 'This account has been suspended by an administrator and cannot access protected management or contribution features.',
      icon: ShieldAlert,
    },
    forbidden: {
      eyebrow: '403 Access Denied · /admin',
      title: 'You do not have administrator access',
      body: `Signed in as ${userEmail || 'standard user'}. Administrative tools, user records, and moderation queues are restricted to verified administrators only.`,
      icon: ShieldAlert,
    },
  }[reason];

  const Icon = copy.icon;

  return (
    <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-24 text-center space-y-6">
      <div className="w-12 h-12 mx-auto border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] flex items-center justify-center">
        <Icon className="w-5 h-5 text-[#1f4e3d] dark:text-[#79b89f]" />
      </div>
      <div className="space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[#68706b] dark:text-[#939d97]">
          {copy.eyebrow}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          {copy.title}
        </h1>
        <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] leading-relaxed max-w-lg mx-auto">
          {copy.body}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {reason === 'unauthenticated' && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-10 px-6 text-xs font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
          >
            Sign in
          </button>
        )}
        {reason === 'unverified' && (
          <>
            {onResendVerification && (
              <button
                type="button"
                onClick={onResendVerification}
                className="h-10 px-5 text-xs font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
              >
                Resend verification email
              </button>
            )}
            {onRefreshSession && (
              <button
                type="button"
                onClick={onRefreshSession}
                className="h-10 px-5 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1a221d] cursor-pointer"
              >
                I have verified — refresh
              </button>
            )}
          </>
        )}
        <button
          type="button"
          onClick={onGoHome}
          className="h-10 px-5 inline-flex items-center gap-1.5 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to Floraverse
        </button>
      </div>
    </div>
  );
}
