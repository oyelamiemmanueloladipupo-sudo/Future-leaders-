import React, { useState } from 'react';
import { BookOpen, Clock, Headphones, LineChart, Loader2, LogIn, Layers } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const APP_ICON_URL = '/src/assets/images/future_leaders_icon_1798189832369.jpg';
const STUDY_BANNER_URL = '/src/assets/images/cbt_dashboard_banner_1798189834494.jpg';

export const AuthGate: React.FC<AuthGateProps> = ({ onSignIn, error }) => {
  const [loading, setLoading] = useState(false);
  const [iconErr, setIconErr] = useState(false);
  const [bannerErr, setBannerErr] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-slate-50 dark:bg-[#090F1D] flex flex-col lg:flex-row">
      {/* Left visual showcase panel */}
      <div className="relative lg:w-1/2 min-h-[240px] lg:min-h-[100dvh] bg-[#0B4DBB] overflow-hidden flex flex-col justify-between p-7 sm:p-10 lg:p-12 text-white">
        {!bannerErr && (
          <img
            src={STUDY_BANNER_URL}
            alt="Focused student preparing for CBT exam"
            referrerPolicy="no-referrer"
            onError={() => setBannerErr(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#06225C]/95 via-[#0B4DBB]/75 to-[#072B73]/80" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/15 ring-1 ring-white/25 flex items-center justify-center shrink-0">
            {!iconErr ? (
              <img
                src={APP_ICON_URL}
                alt="Future Leaders icon"
                referrerPolicy="no-referrer"
                onError={() => setIconErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-bold text-sm">FL</span>
            )}
          </div>
          <span className="text-lg font-bold tracking-tight whitespace-nowrap">
            Future Leaders CBT App
          </span>
        </div>

        <div className="relative z-10 mt-10 lg:mt-0 max-w-md">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
            Practice like it is exam day.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-blue-100 leading-relaxed">
            Full 180-question UTME simulation: 60 Use of English and 40 questions in each of your
            three chosen subjects, spanning 2010 to 2026.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 text-sm text-blue-50">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-blue-200 shrink-0" />
              <span>2-hour real timer</span>
            </div>
            <div className="flex items-center gap-2.5">
              <LineChart className="w-4 h-4 text-blue-200 shrink-0" />
              <span>Detailed analytics</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Headphones className="w-4 h-4 text-blue-200 shrink-0" />
              <span>Voice read-aloud</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-blue-200 shrink-0" />
              <span>Flashcard generator</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 hidden lg:block text-xs text-blue-200/90">
          Developed by Emmanuel Tech
        </div>
      </div>

      {/* Right sign-in panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 sm:p-10 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0B4DBB] dark:text-blue-400 flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>

          <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sign in to your profile
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Continue on your phone, tablet, or laptop anytime — even if you change phones. Just
            sign in with the exact same Gmail account and password to keep your paid access, exam
            history, analytics, and flashcards synced.
          </p>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="mt-7 w-full inline-flex items-center justify-center gap-3 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] disabled:opacity-60 text-white px-5 py-3.5 text-sm font-semibold transition-colors min-h-[48px] cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400 text-center leading-relaxed">
            Includes 3 free practice exams. One-time full access package: ₦3,000 via OPay
            transfer — verified only for your signed-in Gmail account.
          </p>

          <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400 text-center">
            By continuing, you agree to our{' '}
            <a
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline"
            >
              Terms of Service
            </a>{' '}
            and{' '}
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline"
            >
              Privacy Policy
            </a>
            .
          </p>
        </div>

        <p className="mt-6 text-xs text-slate-500 dark:text-slate-400 lg:hidden">
          Developed by Emmanuel Tech
        </p>
      </div>
    </div>
  );
};
