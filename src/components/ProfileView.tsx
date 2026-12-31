import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  LogOut,
  Moon,
  Sun,
  User,
  Volume2,
} from 'lucide-react';
import {
  OPAY_DETAILS,
  OPTIONAL_SUBJECTS,
  PaymentSubmission,
  UserProfile,
} from '../types/cbt';
import { VoiceSettings } from '../hooks/useVoiceAssistant';

interface ProfileViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  payments: PaymentSubmission[];
  trialExamsRemaining?: number;
  trialLimit?: number;
  onOpenPayment?: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onUpdateProfile: (updates: {
    displayName: string;
    photoURL: string;
    targetScore: number;
    preferredSubjects: [string, string, string];
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  voice: {
    isSupported: boolean;
    voices: SpeechSynthesisVoice[];
    settings: VoiceSettings;
    updateSettings: (patch: Partial<VoiceSettings>) => void;
    speak: (text: string, id?: string) => void;
  };
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isAdmin,
  payments,
  trialExamsRemaining = 0,
  trialLimit = 3,
  onOpenPayment,
  darkMode,
  onToggleDarkMode,
  onUpdateProfile,
  onSignOut,
  voice,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [targetScore, setTargetScore] = useState(profile.targetScore);
  const [subjects, setSubjects] = useState<string[]>([...profile.preferredSubjects]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);

  const togglePreferred = (s: string) => {
    setSubjects((prev) => {
      if (prev.includes(s)) return prev.filter((item) => item !== s);
      if (prev.length >= 3) return [...prev.slice(1), s];
      return [...prev, s];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subjects.length !== 3) return;
    setSaving(true);
    setSavedMsg(false);
    try {
      await onUpdateProfile({
        displayName,
        photoURL: profile.photoURL,
        targetScore,
        preferredSubjects: [subjects[0], subjects[1], subjects[2]],
      });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Profile & Preferences
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Sign in with this same Gmail and password on any phone, tablet, or laptop to keep your account, paid access, and results synced.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Identity Card */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {profile.photoURL && !avatarErr ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-16 h-16 rounded-2xl object-cover shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-blue-100 dark:bg-blue-950 text-[#0B4DBB] dark:text-blue-300 flex items-center justify-center shrink-0">
              <User className="w-7 h-7" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
              {profile.displayName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{profile.email}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {isAdmin
                  ? 'Owner / Admin Access Active'
                  : profile.subscriptionStatus === 'active'
                    ? 'Full CBT Package Active (₦3,000 Paid)'
                    : profile.subscriptionStatus === 'pending'
                      ? `Payment Pending · ${trialExamsRemaining}/${trialLimit} Free Exams Left`
                      : `Free Trial (${trialExamsRemaining}/${trialLimit} Exams Remaining)`}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isAdmin && profile.subscriptionStatus !== 'active' && onOpenPayment && (
            <button
              type="button"
              onClick={onOpenPayment}
              className="min-h-[40px] px-4 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Upgrade (₦3,000)
            </button>
          )}
        </div>
      </section>

      {/* Study Preferences Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Student Details & Default Subjects
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={120}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Target JAMB Score (100 – 400)
            </label>
            <input
              type="number"
              min={100}
              max={400}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            Default 3 Optional Subjects ({subjects.length}/3)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {OPTIONAL_SUBJECTS.map((subj) => {
              const selected = subjects.includes(subj);
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => togglePreferred(subj)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    selected
                      ? 'border-[#0B4DBB] bg-[#0B4DBB] text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="truncate">{subj}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || subjects.length !== 3}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Preferences</span>
          </button>
          {savedMsg && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Saved successfully
            </span>
          )}
        </div>
      </form>

      {/* Appearance & Voice Settings */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Night Study Theme</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Switch between crisp daylight and deep dark mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#0B4DBB] dark:text-blue-400" />
              <span>Voice Assistant</span>
            </h3>
            {voice.isSupported && (
              <button
                type="button"
                onClick={() =>
                  voice.speak('Welcome to Future Leaders CBT App. Better future.', 'profile-test')
                }
                className="text-xs font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Test Voice
              </button>
            )}
          </div>

          {!voice.isSupported ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your browser does not support speech synthesis.
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Reading Speed: <span className="font-mono font-bold">{voice.settings.rate.toFixed(1)}×</span>
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={1.5}
                  step={0.1}
                  value={voice.settings.rate}
                  onChange={(e) => voice.updateSettings({ rate: Number(e.target.value) })}
                  className="w-full accent-[#0B4DBB]"
                />
              </div>

              {voice.voices.length > 0 && (
                <select
                  value={voice.settings.voiceURI}
                  onChange={(e) => voice.updateSettings({ voiceURI: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">Default System Voice</option>
                  {voice.voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </section>

      {/* OPay Receipt Summary */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Package & Payment Details
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Official OPay Account: <span className="font-mono font-semibold">{OPAY_DETAILS.accountNumber}</span> · {OPAY_DETAILS.accountName} · ₦{OPAY_DETAILS.amount.toLocaleString()}
        </p>

        {payments.length > 0 && (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {p.reference}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    ₦{p.amount.toLocaleString()} · {p.senderName}
                  </p>
                </div>
                <span className="font-semibold capitalize text-slate-700 dark:text-slate-200">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="text-xs text-slate-500 dark:text-slate-400 text-center pb-4 space-y-1.5">
        <p>
          <a href="/privacy" target="_blank" rel="noreferrer" className="text-[#0B4DBB] dark:text-blue-400 hover:underline font-medium">
            Privacy Policy
          </a>
          <span className="mx-2">·</span>
          <a href="/terms" target="_blank" rel="noreferrer" className="text-[#0B4DBB] dark:text-blue-400 hover:underline font-medium">
            Terms of Service
          </a>
        </p>
        <p>Future Leaders CBT App · Developed by Emmanuel Tech</p>
      </footer>
    </div>
  );
};
