import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Layers,
  Loader2,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  EXAM_YEARS,
  ExamResultRecord,
  MANDATORY_SUBJECT,
  OPTIONAL_SUBJECTS,
  UserProfile,
  YearSelection,
} from '../types/cbt';
import { formatTimeClock } from '../lib/scoring';
import { getSubjectQuestionPool, TOTAL_QUESTION_POOL_SIZE } from '../lib/questionBank';

interface DashboardProps {
  profile: UserProfile;
  results: ExamResultRecord[];
  flashcardsCount: number;
  isTrialUser?: boolean;
  trialExamsRemaining?: number;
  trialLimit?: number;
  onOpenPayment?: () => void;
  onStartExam: (config: {
    optionalSubjects: [string, string, string];
    selectedYear: YearSelection;
    useAIBoost: boolean;
  }) => Promise<void>;
  onOpenResult: (result: ExamResultRecord) => void;
  onNavigate: (view: 'literature' | 'analytics' | 'flashcards' | 'profile') => void;
  startingExam: boolean;
  statusBanner: string | null;
}

const BANNER_URL = '/src/assets/images/cbt_dashboard_banner_1798189834494.jpg';

export const Dashboard: React.FC<DashboardProps> = ({
  profile,
  results,
  flashcardsCount,
  isTrialUser = false,
  trialExamsRemaining = 0,
  trialLimit = 3,
  onOpenPayment,
  onStartExam,
  onOpenResult,
  onNavigate,
  startingExam,
  statusBanner,
}) => {
  const [selectedOptional, setSelectedOptional] = useState<string[]>(
    profile.preferredSubjects.length === 3
      ? [...profile.preferredSubjects]
      : ['Mathematics', 'Physics', 'Chemistry']
  );
  const [selectedYear, setSelectedYear] = useState<YearSelection>('ALL');
  const [useAIBoost, setUseAIBoost] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);

  // Pre-warm lazy question pools for the active subjects during browser idle time
  useEffect(() => {
    const subjectsToWarm = [MANDATORY_SUBJECT, ...selectedOptional];
    const warm = () => {
      for (const s of subjectsToWarm) {
        getSubjectQuestionPool(s);
      }
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warm, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warm, 180);
    return () => window.clearTimeout(timer);
  }, [selectedOptional]);

  const toggleSubject = (subject: string) => {
    setValidationError(null);
    setSelectedOptional((prev) => {
      if (prev.includes(subject)) {
        return prev.filter((s) => s !== subject);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), subject];
      }
      return [...prev, subject];
    });
  };

  const handleLaunch = async () => {
    if (selectedOptional.length !== 3) {
      setValidationError('Please select exactly 3 optional subjects to pair with Use of English.');
      return;
    }
    setValidationError(null);
    await onStartExam({
      optionalSubjects: [selectedOptional[0], selectedOptional[1], selectedOptional[2]],
      selectedYear,
      useAIBoost,
    });
  };

  const totalExams = results.length;
  const bestScore = totalExams > 0 ? Math.max(...results.map((r) => r.jambScore)) : 0;
  const avgScore =
    totalExams > 0
      ? Math.round(results.reduce((sum, r) => sum + r.jambScore, 0) / totalExams)
      : 0;

  return (
    <div className="space-y-8">
      {/* Compact Hero Strip */}
      <section className="relative rounded-2xl overflow-hidden bg-[#0B4DBB] text-white">
        {!bannerFailed && (
          <img
            src={BANNER_URL}
            alt="Student studying for UTME"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-25"
          />
        )}
        <div className="relative z-10 px-5 py-6 sm:px-8 sm:py-9 flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-blue-100">
              Future Leaders CBT · {TOTAL_QUESTION_POOL_SIZE.toLocaleString()} Questions · 2010–2026
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
              Welcome back, {profile.displayName.split(' ')[0]}
            </h1>
            <p className="mt-2 text-sm text-blue-100 leading-relaxed">
              Every practice session draws a fresh, varied 180-question exam (60 English + 40 × 3
              subjects) timed for 2 hours, with instant corrections and performance analytics.
            </p>
          </div>
          <div className="flex items-center gap-5 sm:gap-7 shrink-0">
            <div>
              <p className="text-xs text-blue-200">Target Score</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold">{profile.targetScore}/400</p>
            </div>
            <div className="w-px h-9 bg-white/25" />
            <div>
              <p className="text-xs text-blue-200">Question Bank</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold">
                {TOTAL_QUESTION_POOL_SIZE.toLocaleString()}+
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Free Trial Banner (only visible for unpaid students) */}
      {isTrialUser && onOpenPayment && (
        <section className="rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
              {trialExamsRemaining > 0
                ? `Free Trial: ${trialExamsRemaining} of ${trialLimit} practice exams remaining`
                : `All ${trialLimit} free trial exams completed`}
            </p>
            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
              {trialExamsRemaining > 0
                ? 'Try full 180-question exams free before completing your one-time ₦3,000 OPay registration.'
                : 'Complete your one-time ₦3,000 OPay transfer to unlock unlimited exams.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPayment}
            className="min-h-[40px] px-4 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pay ₦3,000 to Unlock
          </button>
        </section>
      )}

      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Exams Completed</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {totalExams}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Best JAMB Score</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B4DBB] dark:text-blue-400">
            {totalExams > 0 ? `${bestScore}/400` : '—'}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Score</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {totalExams > 0 ? `${avgScore}/400` : '—'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('flashcards')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0B4DBB] dark:hover:border-blue-500 transition-colors p-5 cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Flashcards</p>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {flashcardsCount}
            </span>
            <Layers className="w-4 h-4 text-[#0B4DBB] dark:text-blue-400" />
          </div>
        </button>
      </section>

      {/* Main Split: Exam Configurator + Recent Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Exam Setup Builder */}
        <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Start New CBT Practice Exam
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Use of English (60 questions) · 3 optional subjects (40 each) · 2 hours timer
              </p>
            </div>
            <div className="text-xs font-mono font-semibold text-[#0B4DBB] dark:text-blue-400 whitespace-nowrap">
              {1 + selectedOptional.length}/4 Subjects Ready
            </div>
          </div>

          {statusBanner && (
            <div className="mt-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 text-xs font-medium text-blue-800 dark:text-blue-200">
              {statusBanner}
            </div>
          )}

          {validationError && (
            <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {validationError}
            </div>
          )}

          {/* Mandatory English */}
          <div className="mt-6">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Compulsory Subject
            </p>
            <div className="flex items-center justify-between rounded-xl border border-[#0B4DBB]/30 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-[#0B4DBB] dark:text-blue-400" />
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {MANDATORY_SUBJECT}
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-[#0B4DBB] dark:text-blue-300">
                60 Questions · Included
              </span>
            </div>
          </div>

          {/* 3 Optional Subjects */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Select 3 Optional Subjects (40 questions each)
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedOptional.length} of 3 selected
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {OPTIONAL_SUBJECTS.map((subj) => {
                const isSelected = selectedOptional.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0B4DBB] bg-[#0B4DBB] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    <span className="truncate">{subj}</span>
                    {isSelected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Year Selector (2010–2026 + All) */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2.5">
              <label
                htmlFor="year-select"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Exam Year (2010 – 2026)</span>
              </label>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedYear === 'ALL' ? 'Mixed across all 17 years' : `Focused on ${selectedYear}`}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                id="year-select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value as YearSelection)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
              >
                <option value="ALL">All Years (2010 – 2026 Mixture)</option>
                {EXAM_YEARS.slice()
                  .reverse()
                  .map((year) => (
                    <option key={year} value={String(year)}>
                      {year} JAMB Practice Set
                    </option>
                  ))}
              </select>

              <button
                type="button"
                onClick={() => setSelectedYear('ALL')}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  selectedYear === 'ALL'
                    ? 'border-[#0B4DBB] bg-blue-50 dark:bg-blue-950/50 text-[#0B4DBB] dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Mix All Years
              </button>
            </div>
          </div>

          {/* Optional AI Fresh Question Mix */}
          <label className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={useAIBoost}
              onChange={(e) => setUseAIBoost(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0B4DBB] rounded cursor-pointer"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                <Sparkles className="w-4 h-4 text-[#0B4DBB] dark:text-blue-400 shrink-0" />
                <span>Include freshly generated JAMB questions</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Adds brand-new subject questions for your chosen year before starting (takes a few
                extra seconds). Every exam is always shuffled and varied either way.
              </p>
            </div>
          </label>

          {/* Start CTA */}
          <button
            type="button"
            onClick={handleLaunch}
            disabled={startingExam || selectedOptional.length !== 3}
            className="mt-6 w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] disabled:opacity-60 text-white px-6 py-4 text-sm sm:text-base font-bold transition-colors min-h-[52px] cursor-pointer"
          >
            {startingExam ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Preparing Your 180-Question Exam...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Start 2-Hour CBT Exam (180 Questions)</span>
              </>
            )}
          </button>
        </section>

        {/* Sidebar: 2026 Literature Hub + Recent History */}
        <aside className="lg:col-span-4 space-y-5">
          <button
            type="button"
            onClick={() => onNavigate('literature')}
            className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0B4DBB] dark:hover:border-blue-500 transition-colors p-5 cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0B4DBB] dark:text-blue-400 flex items-center justify-center shrink-0">
                <BookMarked className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B4DBB] transition-colors shrink-0 mt-1" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              JAMB Literature Hub
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Study <em>Wounds to Wings</em> (latest novel), <em>The Lekki Headmaster</em>, drama,
              prose &amp; poetry guides and practice separately.
            </p>
          </button>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Attempts</h2>
            {results.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                View All
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <div className="py-10 text-center">
              <TrendingUp className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                No exams taken yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Complete your first 2-hour practice test to unlock full analytics reports and
                corrections here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.slice(0, 5).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onOpenResult(r)}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                        {r.jambScore}/400
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {r.selectedYear === 'ALL' ? '2010–2026' : r.selectedYear}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {r.subjects.slice(1).join(', ')}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <Clock className="w-3 h-3" />
                      <span>{formatTimeClock(r.timeUsedSeconds)}</span>
                      <span>·</span>
                      <span>{r.accuracy}% acc</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
          </div>
        </aside>
      </div>
    </div>
  );
};
