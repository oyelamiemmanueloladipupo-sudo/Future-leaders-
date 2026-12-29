import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MinusCircle,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExamResultRecord, ReviewItem } from '../types/cbt';
import { formatTimeClock } from '../lib/scoring';

interface ResultsAndAnalyticsProps {
  result: ExamResultRecord;
  darkMode: boolean;
  onBack: () => void;
  onSaveFlashcard: (item: ReviewItem) => Promise<void>;
  voice: {
    isSupported: boolean;
    isSpeaking: boolean;
    activeId: string | null;
    speak: (text: string, id?: string) => void;
    stop: () => void;
  };
}

const LETTERS = ['A', 'B', 'C', 'D'];

export const ResultsAndAnalytics: React.FC<ResultsAndAnalyticsProps> = ({
  result,
  darkMode,
  onBack,
  onSaveFlashcard,
  voice,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'wrong' | 'skipped' | 'correct'>('wrong');
  const [filterSubject, setFilterSubject] = useState<string>('ALL');
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [advice, setAdvice] = useState<string | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState<string | null>(null);

  const filteredReviews = useMemo(() => {
    return result.reviews.filter((r) => {
      if (filterSubject !== 'ALL' && r.subject !== filterSubject) return false;
      if (filterStatus === 'wrong') return !r.isCorrect && r.selectedIndex !== -1;
      if (filterStatus === 'skipped') return r.selectedIndex === -1;
      if (filterStatus === 'correct') return r.isCorrect;
      return true;
    });
  }, [filterStatus, filterSubject, result.reviews]);

  const weakTopics = useMemo(
    () => result.topicBreakdown.filter((t) => t.accuracy < 65).slice(0, 6),
    [result.topicBreakdown]
  );

  const strongTopics = useMemo(
    () =>
      [...result.topicBreakdown]
        .filter((t) => t.accuracy >= 70)
        .sort((a, b) => b.accuracy - a.accuracy)
        .slice(0, 5),
    [result.topicBreakdown]
  );

  const handleSaveCard = async (item: ReviewItem) => {
    setSavingId(item.questionId);
    try {
      await onSaveFlashcard(item);
      setSavedIds((prev) => ({ ...prev, [item.questionId]: true }));
    } finally {
      setSavingId(null);
    }
  };

  const handleGetAdvice = async () => {
    setAdviceLoading(true);
    setAdviceError(null);
    try {
      const res = await fetch('/api/analytics/advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jambScore: result.jambScore,
          selectedYear: result.selectedYear,
          subjectBreakdown: result.subjectBreakdown.map((s) => ({
            subject: s.subject,
            score: s.score,
            accuracy: s.accuracy,
          })),
          weakTopics,
          strongTopics,
        }),
      });
      const data = (await res.json()) as { advice?: string; error?: string };
      if (!res.ok || !data.advice) {
        throw new Error(data.error || 'Could not generate study plan.');
      }
      setAdvice(data.advice);
    } catch (err) {
      setAdviceError(err instanceof Error ? err.message : 'Unable to fetch study plan right now.');
    } finally {
      setAdviceLoading(false);
    }
  };

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';

  const scoreVerdict =
    result.jambScore >= 300
      ? 'Excellent distinction'
      : result.jambScore >= 250
        ? 'Strong competitive score'
        : result.jambScore >= 200
          ? 'Solid foundation — keep pushing'
          : 'Review weak topics below to boost your score';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            voice.stop();
            onBack();
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {result.selectedYear === 'ALL' ? '2010–2026 Mixed Set' : `${result.selectedYear} Set`} ·{' '}
          {result.totalQuestions} Questions
        </span>
      </div>

      {/* Instant Score Summary Hero */}
      <section className="rounded-2xl bg-[#0B4DBB] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-blue-100">
            Instant Score Evaluation · {scoreVerdict}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-5xl sm:text-6xl font-extrabold font-mono tabular-nums tracking-tight">
              {result.jambScore}
            </span>
            <span className="text-2xl font-bold text-blue-200 font-mono">/400</span>
          </div>
          <p className="mt-2 text-sm text-blue-100">
            Accuracy: {result.accuracy}% · Completed in {formatTimeClock(result.timeUsedSeconds)} of{' '}
            {formatTimeClock(result.durationSeconds)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:gap-8 shrink-0">
          <div>
            <p className="text-xs text-blue-200">Correct</p>
            <p className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold">
              {result.correctCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-blue-200">Wrong</p>
            <p className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold">
              {result.wrongCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-blue-200">Skipped</p>
            <p className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold">
              {result.skippedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Subject Score Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {result.subjectBreakdown.map((s) => (
          <div
            key={s.subject}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"
          >
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
              {s.subject}
            </p>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
                {s.score}
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">/100</span>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              {s.correct} right · {s.wrong} wrong · {s.skipped} skip
            </p>
          </div>
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Subject Performance Report (/100)
          </h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={result.subjectBreakdown.map((s) => ({
                  name: s.subject.length > 14 ? `${s.subject.slice(0, 12)}…` : s.subject,
                  score: s.score,
                }))}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" stroke={axisColor} tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} stroke={axisColor} tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" fill="#0B4DBB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Accuracy by Exam Era
          </h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={result.yearBreakdown}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="era" stroke={axisColor} tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} stroke={axisColor} tick={{ fontSize: 12 }} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="accuracy" fill="#0284C7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Topic Mastery & Study Plan */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Weak Topics to Focus On
          </h2>
          {weakTopics.length === 0 ? (
            <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
              Great balance! No topic fell below 65% accuracy on this exam.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {weakTopics.map((t) => (
                <div key={`${t.subject}-${t.topic}`}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {t.topic} · <span className="text-slate-500 dark:text-slate-400">{t.subject}</span>
                    </span>
                    <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-bold">
                      {t.accuracy}% ({t.correct}/{t.total})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 rounded-full"
                      style={{ width: `${Math.max(4, t.accuracy)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Personalized Study Action Plan
            </h2>
            <button
              type="button"
              onClick={handleGetAdvice}
              disabled={adviceLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4DBB] hover:bg-[#093E99] disabled:opacity-60 text-white px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {adviceLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{advice ? 'Refresh Plan' : 'Generate Plan'}</span>
            </button>
          </div>

          {adviceError && (
            <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{adviceError}</p>
          )}

          {advice ? (
            <div className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
              {advice}
            </div>
          ) : (
            <div className="mt-4 flex-1 flex flex-col justify-center text-sm text-slate-600 dark:text-slate-300 space-y-2">
              <p className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="w-3.5 h-3.5" />
                Strongest topics: {strongTopics.length > 0 ? strongTopics.map((s) => s.topic).join(', ') : 'Keep practicing to identify strengths'}
              </p>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Click "Generate Plan" for a tailored 4-step study roadmap based on your exact
                subject scores and missed topics.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Corrections Review Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Corrections & Step-by-Step Explanations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Review every question, listen to explanations aloud, or save weak questions as flashcards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
              {(['wrong', 'skipped', 'correct', 'all'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
                    filterStatus === status
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              <option value="ALL">All Subjects</option>
              {result.subjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No questions match this filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('all');
                setFilterSubject('ALL');
              }}
              className="mt-3 text-xs font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Show all questions
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredReviews.slice(0, 100).map((item, idx) => {
              const isSkipped = item.selectedIndex === -1;
              const speechKey = `rev-${item.questionId}`;
              const isSpeakingThis = voice.isSpeaking && voice.activeId === speechKey;
              const isSaved = Boolean(savedIds[item.questionId]);

              return (
                <article
                  key={`${item.questionId}-${idx}`}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {item.subject}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.topic}</span>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        item.isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isSkipped
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {item.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Correct</span>
                        </>
                      ) : isSkipped ? (
                        <>
                          <MinusCircle className="w-4 h-4" />
                          <span>Skipped</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>Wrong</span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-relaxed">
                    {item.question}
                  </p>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {item.options.map((opt, oIdx) => {
                      const isCorrectOpt = oIdx === item.correctIndex;
                      const isUserOpt = oIdx === item.selectedIndex;
                      return (
                        <div
                          key={`${item.questionId}-o-${oIdx}`}
                          className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm flex items-start gap-2.5 ${
                            isCorrectOpt
                              ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100'
                              : isUserOpt && !isCorrectOpt
                                ? 'border-rose-400 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className="font-mono font-bold shrink-0">{LETTERS[oIdx]}.</span>
                          <span className="flex-1">{opt}</span>
                          {isCorrectOpt && (
                            <span className="text-[11px] font-semibold shrink-0">Correct</span>
                          )}
                          {isUserOpt && !isCorrectOpt && (
                            <span className="text-[11px] font-semibold shrink-0">Yours</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
                      <strong className="text-slate-900 dark:text-white">Explanation:</strong>{' '}
                      {item.explanation}
                    </p>

                    <div className="flex items-center gap-2 shrink-0">
                      {voice.isSupported && (
                        <button
                          type="button"
                          onClick={() =>
                            voice.speak(
                              `${item.question}. Correct answer is option ${LETTERS[item.correctIndex]}: ${item.options[item.correctIndex]}. Explanation: ${item.explanation}`,
                              speechKey
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            isSpeakingThis
                              ? 'border-[#0B4DBB] bg-[#0B4DBB] text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isSpeakingThis ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isSpeakingThis ? 'Stop' : 'Read'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isSaved || savingId === item.questionId}
                        onClick={() => handleSaveCard(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                      >
                        {isSaved ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Saved</span>
                          </>
                        ) : savingId === item.questionId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5" />
                            <span>Flashcard</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
