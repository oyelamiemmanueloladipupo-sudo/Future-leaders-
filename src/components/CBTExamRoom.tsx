import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  Moon,
  Send,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ActiveExamSession } from '../types/cbt';
import { formatTimeClock } from '../lib/scoring';
import { CalculatorModal } from './CalculatorModal';
import { VoiceSettings } from '../hooks/useVoiceAssistant';

interface CBTExamRoomProps {
  session: ActiveExamSession;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onAnswer: (questionId: string, optionIndex: number | null) => void;
  onToggleFlag: (questionId: string) => void;
  onTickSecond: () => void;
  onSubmitExam: (timeUsedSeconds: number) => void;
  onAbortExam: () => void;
  voice: {
    isSupported: boolean;
    isSpeaking: boolean;
    settings: VoiceSettings;
    updateSettings: (patch: Partial<VoiceSettings>) => void;
    speak: (text: string, id?: string) => void;
    stop: () => void;
  };
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export const CBTExamRoom: React.FC<CBTExamRoomProps> = ({
  session,
  darkMode,
  onToggleDarkMode,
  onAnswer,
  onToggleFlag,
  onTickSecond,
  onSubmitExam,
  onAbortExam,
  voice,
}) => {
  const [activeSubject, setActiveSubject] = useState<string>(session.subjects[0]);
  const [questionIndexInSubject, setQuestionIndexInSubject] = useState(0);
  const [showCalc, setShowCalc] = useState(false);
  const [showGridDrawer, setShowGridDrawer] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const questionsBySubject = useMemo(() => {
    const map = new Map<string, typeof session.questions>();
    for (const s of session.subjects) {
      map.set(
        s,
        session.questions.filter((q) => q.subject === s)
      );
    }
    return map;
  }, [session.questions, session.subjects]);

  const currentList = questionsBySubject.get(activeSubject) ?? [];
  const currentQ = currentList[questionIndexInSubject] ?? currentList[0];

  const totalAnswered = Object.keys(session.answers).length;
  const totalFlagged = Object.values(session.flagged).filter(Boolean).length;
  const isLowTime = session.remainingSeconds <= 15 * 60;
  const isCriticalTime = session.remainingSeconds <= 5 * 60;

  // Countdown timer tick
  useEffect(() => {
    const timer = window.setInterval(() => {
      onTickSecond();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onTickSecond]);

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (session.remainingSeconds <= 0) {
      voice.stop();
      onSubmitExam(session.durationSeconds);
    }
  }, [onSubmitExam, session.durationSeconds, session.remainingSeconds, voice]);

  // Auto-read question when moving if enabled
  useEffect(() => {
    if (voice.settings.autoRead && currentQ) {
      const optionsText = currentQ.options
        .map((opt, idx) => `Option ${OPTION_LETTERS[idx]}: ${opt}`)
        .join('. ');
      voice.speak(`${currentQ.subject} question ${questionIndexInSubject + 1}. ${currentQ.question}. ${optionsText}`, currentQ.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQ?.id, voice.settings.autoRead]);

  const goNext = useCallback(() => {
    if (questionIndexInSubject < currentList.length - 1) {
      setQuestionIndexInSubject((i) => i + 1);
    } else {
      const subjIdx = session.subjects.indexOf(activeSubject);
      if (subjIdx < session.subjects.length - 1) {
        setActiveSubject(session.subjects[subjIdx + 1]);
        setQuestionIndexInSubject(0);
      }
    }
  }, [activeSubject, currentList.length, questionIndexInSubject, session.subjects]);

  const goPrev = useCallback(() => {
    if (questionIndexInSubject > 0) {
      setQuestionIndexInSubject((i) => i - 1);
    } else {
      const subjIdx = session.subjects.indexOf(activeSubject);
      if (subjIdx > 0) {
        const prevSubj = session.subjects[subjIdx - 1];
        const prevCount = questionsBySubject.get(prevSubj)?.length ?? 1;
        setActiveSubject(prevSubj);
        setQuestionIndexInSubject(prevCount - 1);
      }
    }
  }, [activeSubject, questionIndexInSubject, questionsBySubject, session.subjects]);

  // Keyboard shortcuts (real JAMB CBT ergonomics)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSubmitModal || showExitModal) return;
      const key = e.key.toLowerCase();
      if (key === 'k' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setShowCalc((prev) => !prev);
        return;
      }
      if (showCalc) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (currentQ) {
        if (key === 'a') onAnswer(currentQ.id, 0);
        else if (key === 'b') onAnswer(currentQ.id, 1);
        else if (key === 'c') onAnswer(currentQ.id, 2);
        else if (key === 'd') onAnswer(currentQ.id, 3);
        else if (key === 'f') onToggleFlag(currentQ.id);
      }
      if (key === 'n' || key === 'arrowright') goNext();
      else if (key === 'p' || key === 'arrowleft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQ, goNext, goPrev, onAnswer, onToggleFlag, showCalc, showExitModal, showSubmitModal]);

  const handleReadCurrent = () => {
    if (!currentQ) return;
    const optionsText = currentQ.options
      .map((opt, idx) => `Option ${OPTION_LETTERS[idx]}: ${opt}`)
      .join('. ');
    voice.speak(
      `${currentQ.subject} question ${questionIndexInSubject + 1}. ${currentQ.question}. ${optionsText}`,
      currentQ.id
    );
  };

  const confirmSubmit = () => {
    voice.stop();
    setShowSubmitModal(false);
    const elapsed = session.durationSeconds - session.remainingSeconds;
    onSubmitExam(elapsed);
  };

  if (!currentQ) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 dark:bg-[#090F1D] p-6">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Could not load this question
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Please return to the Practice Dashboard and start your exam again.
          </p>
          <button
            type="button"
            onClick={onAbortExam}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const selectedOpt = session.answers[currentQ.id];
  const isFlagged = Boolean(session.flagged[currentQ.id]);

  const renderNavigatorGrid = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
        <span className="font-semibold">{activeSubject}</span>
        <span className="font-mono tabular-nums">
          {currentList.filter((q) => typeof session.answers[q.id] === 'number').length}/{currentList.length} answered
        </span>
      </div>
      <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2">
        {currentList.map((q, idx) => {
          const answered = typeof session.answers[q.id] === 'number';
          const flagged = Boolean(session.flagged[q.id]);
          const isCurrent = idx === questionIndexInSubject;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setQuestionIndexInSubject(idx);
                setShowGridDrawer(false);
              }}
              className={`h-10 rounded-lg font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer relative flex items-center justify-center ${
                isCurrent
                  ? 'ring-2 ring-[#0B4DBB] dark:ring-blue-400 ring-offset-1 dark:ring-offset-slate-900'
                  : ''
              } ${
                flagged
                  ? 'bg-amber-500 text-white'
                  : answered
                    ? 'bg-[#0B4DBB] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              aria-label={`Question ${idx + 1}${flagged ? ', flagged' : answered ? ', answered' : ', unanswered'}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#0B4DBB] inline-block" /> Answered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Flagged
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700 inline-block" /> Unanswered
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#090F1D] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Compact Sticky Exam Top Bar */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowExitModal(true)}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Exit
            </button>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <span className="hidden sm:inline text-xs font-bold truncate">
              {session.selectedYear === 'ALL' ? '2010–2026 Mix' : session.selectedYear} · {totalAnswered}/{session.questions.length}
            </span>
          </div>

          {/* 2-Hour Countdown Timer */}
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono tabular-nums text-sm sm:text-base font-bold shrink-0 ${
              isCriticalTime
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300'
                : isLowTime
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                  : 'bg-blue-50 text-[#0B4DBB] dark:bg-blue-950/70 dark:text-blue-300'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{formatTimeClock(session.remainingSeconds)}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCalc(true)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Open CBT Calculator"
              aria-label="Open Calculator"
            >
              <Calculator className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={darkMode ? 'Light mode' : 'Dark mode'}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowGridDrawer(true)}
              className="lg:hidden min-h-[40px] px-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 text-xs font-mono font-bold cursor-pointer"
              aria-label="Question navigator"
            >
              <Grid className="w-4 h-4" />
              <span className="hidden sm:inline">{totalAnswered}/{session.questions.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4DBB] hover:bg-[#093E99] text-white px-3 sm:px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit</span>
            </button>
          </div>
        </div>

        {/* Subject Tabs */}
        <div className="border-t border-slate-100 dark:border-slate-800 overflow-x-auto no-scrollbar">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 flex items-center gap-1.5 sm:gap-2 py-2">
            {session.subjects.map((subj) => {
              const list = questionsBySubject.get(subj) ?? [];
              const done = list.filter((q) => typeof session.answers[q.id] === 'number').length;
              const active = subj === activeSubject;
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => {
                    setActiveSubject(subj);
                    setQuestionIndexInSubject(0);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B4DBB] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {subj} ({done}/{list.length})
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Exam Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start pb-24 lg:pb-8">
        {/* Question Card */}
        <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-7 lg:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">{currentQ.subject}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Q{questionIndexInSubject + 1} of {currentList.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{currentQ.year}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQ.topic}</span>
              {currentQ.isAIGenerated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0B4DBB] dark:text-blue-400 font-semibold">Fresh set</span>
                </>
              )}
            </div>

            {voice.isSupported && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReadCurrent}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    voice.isSpeaking
                      ? 'bg-[#0B4DBB] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {voice.isSpeaking ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Read Aloud</span>
                    </>
                  )}
                </button>
                <label className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={voice.settings.autoRead}
                    onChange={(e) => voice.updateSettings({ autoRead: e.target.checked })}
                    className="accent-[#0B4DBB]"
                  />
                  Auto
                </label>
              </div>
            )}
          </div>

          <h2 className="mt-6 text-lg sm:text-xl font-semibold leading-relaxed text-slate-900 dark:text-white">
            {currentQ.question}
          </h2>

          {/* Options */}
          <div className="mt-6 space-y-3">
            {currentQ.options.map((opt, idx) => {
              const isSelected = selectedOpt === idx;
              return (
                <button
                  key={`${currentQ.id}-opt-${idx}`}
                  type="button"
                  onClick={() => onAnswer(currentQ.id, idx)}
                  className={`w-full min-h-[52px] rounded-xl border p-4 text-left flex items-start gap-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0B4DBB] bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected
                        ? 'bg-[#0B4DBB] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="text-sm sm:text-base leading-snug pt-0.5">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Action Row */}
          <div className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleFlag(currentQ.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold min-h-[42px] cursor-pointer ${
                  isFlagged
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className={`w-3.5 h-3.5 ${isFlagged ? 'fill-current' : ''}`} />
                <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
              </button>
              {typeof selectedOpt === 'number' && (
                <button
                  type="button"
                  onClick={() => onAnswer(currentQ.id, null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[42px] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={activeSubject === session.subjects[0] && questionIndexInSubject === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 min-h-[44px] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="mt-4 hidden lg:block text-[11px] text-slate-400 dark:text-slate-500">
            Keyboard shortcuts: A–D select option · Arrow keys or P/N navigate · F flag · K calculator
          </p>
        </section>

        {/* Desktop Sidebar Navigator */}
        <aside className="hidden lg:block lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sticky top-32">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Question Navigator
          </h3>
          {renderNavigatorGrid()}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <span>Total Answered</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {totalAnswered} / {session.questions.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Flagged for Review</span>
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                {totalFlagged}
              </span>
            </div>
          </div>
        </aside>
      </main>

      {/* Mobile Grid Drawer */}
      {showGridDrawer && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/50 backdrop-blur-xs flex items-end">
          <div className="w-full max-h-[80vh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 pb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Question Navigator
              </h3>
              <button
                type="button"
                onClick={() => setShowGridDrawer(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavigatorGrid()}
          </div>
        </div>
      )}

      {/* Calculator Modal */}
      {showCalc && <CalculatorModal onClose={() => setShowCalc(false)} />}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#0B4DBB] dark:text-blue-400 shrink-0" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Submit Exam Now?
              </h3>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your exam will be scored instantly out of 400 with detailed corrections and analytics.
            </p>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {session.subjects.map((subj) => {
                const list = questionsBySubject.get(subj) ?? [];
                const ans = list.filter((q) => typeof session.answers[q.id] === 'number').length;
                return (
                  <div key={subj} className="py-2 flex items-center justify-between">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{subj}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {ans} / {list.length} answered
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Continue Exam
              </button>
              <button
                type="button"
                onClick={confirmSubmit}
                className="rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
              >
                Submit & Score
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Modal */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Leave Exam?</h3>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your current attempt will not be scored unless you submit it first.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  voice.stop();
                  onAbortExam();
                }}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Leave Without Saving
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
