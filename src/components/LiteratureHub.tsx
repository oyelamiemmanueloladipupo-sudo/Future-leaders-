import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Layers,
  Play,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  JAMB_2026_LITERATURE_QUESTIONS,
  JAMB_2026_LITERATURE_WORKS,
  LiteratureCategory,
  LiteratureQuizItem,
  LiteratureWorkGuide,
} from '../lib/bank/jamb2026Literature';
import { VoiceSettings } from '../hooks/useVoiceAssistant';

interface LiteratureHubProps {
  onCreateFlashcardsBatch: (
    cards: Array<{ subject: string; topic: string; front: string; back: string; sourceYear: string }>
  ) => Promise<void>;
  voice: {
    isSupported: boolean;
    isSpeaking: boolean;
    settings: VoiceSettings;
    speak: (text: string, id?: string) => void;
    stop: () => void;
  };
}

type CategoryFilter = 'all' | LiteratureCategory;
type QuizScope = 'all' | LiteratureCategory | 'principles' | `work:${string}`;
type QuizMode = 'study' | 'quiz';

interface ShuffledQuizQuestion extends LiteratureQuizItem {
  quizId: string;
  shuffledOptions: string[];
  shuffledAnswerIndex: number;
}

const STUDIED_KEY = 'fl_cbt_lit_studied_v1';
const BEST_SCORE_KEY = 'fl_cbt_lit_best_v1';
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function shuffleQuizItems(items: LiteratureQuizItem[], count: number | 'all'): ShuffledQuizQuestion[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const sliced = count === 'all' ? pool : pool.slice(0, Math.min(count, pool.length));
  return sliced.map((item, idx) => {
    const tagged = item.options.map((text, origIdx) => ({ text, origIdx }));
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
    }
    return {
      ...item,
      quizId: `${item.workId}_${idx}_${Date.now()}`,
      shuffledOptions: tagged.map((t) => t.text),
      shuffledAnswerIndex: tagged.findIndex((t) => t.origIdx === item.answerIndex),
    };
  });
}

export const LiteratureHub: React.FC<LiteratureHubProps> = ({
  onCreateFlashcardsBatch,
  voice,
}) => {
  const [activeTab, setActiveTab] = useState<'learn' | 'practice'>('learn');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [savingCards, setSavingCards] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [studiedIds, setStudiedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STUDIED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [bestScorePct, setBestScorePct] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
    } catch {
      return 0;
    }
  });

  // Practice quiz state
  const [quizScope, setQuizScope] = useState<QuizScope>('all');
  const [quizMode, setQuizMode] = useState<QuizMode>('study');
  const [quizCount, setQuizCount] = useState<10 | 20 | 'all'>(10);
  const [quizItems, setQuizItems] = useState<ShuffledQuizQuestion[]>([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    return () => voice.stop();
  }, [voice]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const toggleStudied = (workId: string) => {
    setStudiedIds((prev) => {
      const next = prev.includes(workId) ? prev.filter((id) => id !== workId) : [...prev, workId];
      try {
        localStorage.setItem(STUDIED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const filteredWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return JAMB_2026_LITERATURE_WORKS.filter((work) => {
      if (categoryFilter !== 'all' && work.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        work.title.toLowerCase().includes(q) ||
        work.author.toLowerCase().includes(q) ||
        work.regionLabel.toLowerCase().includes(q) ||
        work.themes.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [categoryFilter, searchQuery]);

  const selectedWork: LiteratureWorkGuide | null = useMemo(
    () => JAMB_2026_LITERATURE_WORKS.find((w) => w.id === selectedWorkId) ?? null,
    [selectedWorkId]
  );

  const matchingQuestions = useMemo(() => {
    if (quizScope === 'all') return JAMB_2026_LITERATURE_QUESTIONS;
    if (quizScope.startsWith('work:')) {
      const id = quizScope.replace('work:', '');
      return JAMB_2026_LITERATURE_QUESTIONS.filter((q) => q.workId === id);
    }
    return JAMB_2026_LITERATURE_QUESTIONS.filter((q) => q.category === quizScope);
  }, [quizScope]);

  const startQuiz = useCallback(
    (overrideScope?: QuizScope) => {
      const scope = overrideScope ?? quizScope;
      if (overrideScope) setQuizScope(overrideScope);
      const source =
        scope === 'all'
          ? JAMB_2026_LITERATURE_QUESTIONS
          : scope.startsWith('work:')
            ? JAMB_2026_LITERATURE_QUESTIONS.filter((q) => q.workId === scope.replace('work:', ''))
            : JAMB_2026_LITERATURE_QUESTIONS.filter((q) => q.category === scope);

      if (source.length === 0) return;
      voice.stop();
      setQuizItems(shuffleQuizItems(source, overrideScope ? 'all' : quizCount));
      setAnswers({});
      setCurrentIdx(0);
      setQuizFinished(false);
      setQuizStarted(true);
      setActiveTab('practice');
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [quizCount, quizScope, voice]
  );

  const finishQuiz = useCallback(() => {
    voice.stop();
    const total = quizItems.length;
    const correct = quizItems.filter((q) => answers[q.quizId] === q.shuffledAnswerIndex).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    if (pct > bestScorePct) {
      setBestScorePct(pct);
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(pct));
      } catch {
        // Ignore storage error
      }
    }
    setQuizFinished(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [answers, bestScorePct, quizItems, voice]);

  const handleRetryMissed = () => {
    const missed = quizItems.filter((q) => answers[q.quizId] !== q.shuffledAnswerIndex);
    if (missed.length === 0) return;
    setQuizItems(shuffleQuizItems(missed, 'all'));
    setAnswers({});
    setCurrentIdx(0);
    setQuizFinished(false);
    setQuizStarted(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Keyboard shortcuts during active quiz
  const activeQ = quizStarted && !quizFinished ? quizItems[currentIdx] : undefined;
  useEffect(() => {
    if (!activeQ) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      const lockedInStudy = quizMode === 'study' && typeof answers[activeQ.quizId] === 'number';
      if (!lockedInStudy) {
        if (key === 'a') setAnswers((p) => ({ ...p, [activeQ.quizId]: 0 }));
        else if (key === 'b') setAnswers((p) => ({ ...p, [activeQ.quizId]: 1 }));
        else if (key === 'c') setAnswers((p) => ({ ...p, [activeQ.quizId]: 2 }));
        else if (key === 'd') setAnswers((p) => ({ ...p, [activeQ.quizId]: 3 }));
      }
      if (key === 'arrowright' || key === 'n') {
        if (currentIdx < quizItems.length - 1) setCurrentIdx((i) => i + 1);
      } else if (key === 'arrowleft' || key === 'p') {
        if (currentIdx > 0) setCurrentIdx((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeQ, answers, currentIdx, quizItems.length, quizMode]);

  const handleSaveWorkFlashcards = async (work: LiteratureWorkGuide) => {
    setSavingCards(true);
    try {
      await onCreateFlashcardsBatch([
        {
          subject:
            work.category === 'use-of-english-novel' ? 'Use of English' : 'Literature in English',
          topic: work.title,
          front: `Who wrote "${work.title}" (${work.regionLabel}) and what is its central story?`,
          back: `${work.author}. ${work.overview.slice(0, 260)}${work.overview.length > 260 ? '…' : ''}`,
          sourceYear: '2026',
        },
        {
          subject:
            work.category === 'use-of-english-novel' ? 'Use of English' : 'Literature in English',
          topic: work.title,
          front: `Key themes in "${work.title}" by ${work.author}`,
          back: work.themes.join(' · '),
          sourceYear: '2026',
        },
        {
          subject:
            work.category === 'use-of-english-novel' ? 'Use of English' : 'Literature in English',
          topic: work.title,
          front: `Major literary devices in "${work.title}"`,
          back: work.devices.join(' · '),
          sourceYear: '2026',
        },
      ]);
      showToast(`Saved 3 flashcards for "${work.title}"`);
    } catch {
      showToast('Could not save flashcards right now.');
    } finally {
      setSavingCards(false);
    }
  };

  const handleSaveQuestionFlashcard = async (q: ShuffledQuizQuestion) => {
    try {
      await onCreateFlashcardsBatch([
        {
          subject:
            q.category === 'use-of-english-novel' ? 'Use of English' : 'Literature in English',
          topic: q.workTitle,
          front: q.question,
          back: `${OPTION_LETTERS[q.shuffledAnswerIndex]}. ${q.shuffledOptions[q.shuffledAnswerIndex]} — ${q.explanation}`,
          sourceYear: '2026',
        },
      ]);
      showToast('Saved question to your Flashcards deck');
    } catch {
      showToast('Could not save flashcard right now.');
    }
  };

  const handleReadWork = (work: LiteratureWorkGuide) => {
    if (voice.isSpeaking) {
      voice.stop();
      return;
    }
    voice.speak(
      `${work.title} by ${work.author}. ${work.regionLabel}. Overview: ${work.overview}. Key themes: ${work.themes.join(', ')}. Exam tip: ${work.examTips}`,
      `work_${work.id}`
    );
  };

  const quizCorrectCount = quizItems.filter((q) => answers[q.quizId] === q.shuffledAnswerIndex).length;
  const quizPct = quizItems.length > 0 ? Math.round((quizCorrectCount / quizItems.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-[#0B4DBB] text-white px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-blue-100">
              Latest JAMB / UTME Reading Texts &amp; Prescribed Syllabus
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
              Literature Study &amp; Practice Hub
            </h1>
            <p className="mt-2 text-sm text-blue-100 leading-relaxed">
              Learn summaries, characters, themes, and literary devices for{' '}
              <em>Wounds to Wings</em> (latest novel), <em>The Lekki Headmaster</em>, and all
              prescribed drama, prose &amp; poetry texts — then practice them separately with instant
              corrections and voice read-aloud.
            </p>
          </div>
          <div className="flex items-center gap-6 shrink-0">
            <div>
              <p className="text-xs text-blue-200">Prescribed Texts</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold">
                {JAMB_2026_LITERATURE_WORKS.length}
              </p>
            </div>
            <div className="w-px h-9 bg-white/25" />
            <div>
              <p className="text-xs text-blue-200">Studied</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold">
                {studiedIds.length}/{JAMB_2026_LITERATURE_WORKS.length}
              </p>
            </div>
            <div className="w-px h-9 bg-white/25" />
            <div>
              <p className="text-xs text-blue-200">Best Quiz</p>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold">
                {bestScorePct > 0 ? `${bestScorePct}%` : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-white/20 pt-5">
          <button
            type="button"
            onClick={() => {
              voice.stop();
              setActiveTab('learn');
            }}
            className={`min-h-[42px] px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'learn'
                ? 'bg-white text-[#0B4DBB]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Study Guides ({JAMB_2026_LITERATURE_WORKS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              voice.stop();
              setActiveTab('practice');
            }}
            className={`min-h-[42px] px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'practice'
                ? 'bg-white text-[#0B4DBB]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>Practice Literature ({JAMB_2026_LITERATURE_QUESTIONS.length} Qs)</span>
          </button>
        </div>
      </section>

      {/* Inline Toast */}
      {toastMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ---------------- LEARN TAB ---------------- */}
      {activeTab === 'learn' && selectedWork && (
        <article className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                voice.stop();
                setSelectedWorkId(null);
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B4DBB] dark:hover:text-blue-400 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All 2026 Texts</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={() => handleReadWork(selectedWork)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {voice.isSpeaking ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>Stop Audio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Read Aloud</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleStudied(selectedWork.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                  studiedIds.includes(selectedWork.id)
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>{studiedIds.includes(selectedWork.id) ? 'Studied' : 'Mark Studied'}</span>
              </button>
              <button
                type="button"
                disabled={savingCards}
                onClick={() => handleSaveWorkFlashcards(selectedWork)}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>{savingCards ? 'Saving…' : 'Save Flashcards'}</span>
              </button>
              <button
                type="button"
                onClick={() => startQuiz(`work:${selectedWork.id}`)}
                className="min-h-[40px] px-4 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Practice This Text</span>
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#0B4DBB] dark:text-blue-400">
              {selectedWork.regionLabel}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {selectedWork.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              by <span className="font-semibold">{selectedWork.author}</span> · Setting:{' '}
              {selectedWork.setting}
            </p>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Plot &amp; Overview</h3>
            <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200 max-w-4xl">
              {selectedWork.overview}
            </p>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Key Characters / Figures
              </h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
                {selectedWork.keyCharacters.map((c) => (
                  <li key={c} className="leading-snug">
                    • {c}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Major Themes
              </h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
                {selectedWork.themes.map((t) => (
                  <li key={t} className="leading-snug">
                    • {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Literary Devices &amp; Form
              </h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
                {selectedWork.devices.map((d) => (
                  <li key={d} className="leading-snug">
                    • {d}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B4DBB] dark:text-blue-300">
              JAMB Exam Focus
            </h3>
            <p className="mt-1.5 text-sm text-slate-800 dark:text-blue-100 leading-relaxed">
              {selectedWork.examTips}
            </p>
            {selectedWork.syllabusNote && (
              <p className="mt-2 text-xs text-slate-600 dark:text-blue-200/80">
                Note: {selectedWork.syllabusNote}
              </p>
            )}
          </div>

          {selectedWork.chapters && selectedWork.chapters.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Chapter Outline ({selectedWork.chapters.length} Chapters)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                {selectedWork.chapters.map((ch) => (
                  <div
                    key={ch}
                    className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 px-3 py-2 font-medium"
                  >
                    {ch}
                  </div>
                ))}
              </div>
            </section>
          )}
        </article>
      )}

      {activeTab === 'learn' && !selectedWork && (
        <div className="space-y-5">
          {/* Filters & Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All Texts'],
                  ['use-of-english-novel', 'English Novel'],
                  ['drama', 'Drama'],
                  ['prose', 'Prose'],
                  ['poetry', 'Poetry'],
                ] as Array<[CategoryFilter, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategoryFilter(id)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    categoryFilter === id
                      ? 'bg-[#0B4DBB] text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, author, theme..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
              />
            </div>
          </div>

          {/* Works Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredWorks.map((work) => {
              const isStudied = studiedIds.includes(work.id);
              const qCount = JAMB_2026_LITERATURE_QUESTIONS.filter((q) => q.workId === work.id).length;
              return (
                <div
                  key={work.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 hover:border-[#0B4DBB]/50 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#0B4DBB] dark:text-blue-400">
                        {work.regionLabel}
                      </span>
                      {isStudied && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                          <Check className="w-3.5 h-3.5" /> Studied
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                      {work.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {work.author}
                    </p>
                    <p className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {work.overview}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWorkId(work.id);
                        window.scrollTo({ top: 0, behavior: 'instant' });
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                    >
                      Read Study Guide
                    </button>
                    <button
                      type="button"
                      onClick={() => startQuiz(`work:${work.id}`)}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-bold text-[#0B4DBB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Practice ({qCount})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- PRACTICE TAB: SETUP ---------------- */}
      {activeTab === 'practice' && !quizStarted && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 max-w-4xl">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Separate Literature Practice Session
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Practice 2026 JAMB Literature texts and literary devices without starting the full
            2-hour 180-question exam.
          </p>

          <div className="mt-6 space-y-6">
            <div>
              <label
                htmlFor="lit-scope"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Choose Topic or Prescribed Text
              </label>
              <select
                id="lit-scope"
                value={quizScope}
                onChange={(e) => setQuizScope(e.target.value as QuizScope)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
              >
                <option value="all">
                  All JAMB Literature Texts ({JAMB_2026_LITERATURE_QUESTIONS.length} questions)
                </option>
                <option value="work:wounds-to-wings">
                  Latest Novel: Wounds to Wings (Samuel Adekoya) — 20 Qs
                </option>
                <option value="use-of-english-novel">
                  All Use of English Novels (Wounds to Wings &amp; The Lekki Headmaster)
                </option>
                <option value="drama">All Drama (African &amp; Non-African)</option>
                <option value="prose">All Prose (African &amp; Non-African)</option>
                <option value="poetry">All Poetry (African &amp; Non-African)</option>
                <option value="principles">General Literary Principles &amp; Devices</option>
                <optgroup label="Practice a Single Text">
                  {JAMB_2026_LITERATURE_WORKS.map((w) => (
                    <option key={w.id} value={`work:${w.id}`}>
                      {w.title} — {w.author}
                    </option>
                  ))}
                </optgroup>
              </select>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {matchingQuestions.length} verified 2026 questions match this selection.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Feedback Mode
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['study', 'Instant Review'],
                      ['quiz', 'Score at End'],
                    ] as Array<[QuizMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setQuizMode(mode)}
                      className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                        quizMode === mode
                          ? 'border-[#0B4DBB] bg-[#0B4DBB] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Question Count
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {([10, 20, 'all'] as const).map((n) => (
                    <button
                      key={String(n)}
                      type="button"
                      onClick={() => setQuizCount(n)}
                      className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                        quizCount === n
                          ? 'border-[#0B4DBB] bg-[#0B4DBB] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {n === 'all' ? 'All' : `${n} Qs`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => startQuiz()}
              disabled={matchingQuestions.length === 0}
              className="w-full sm:w-auto min-h-[48px] px-7 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Literature Practice</span>
            </button>
          </div>
        </section>
      )}

      {/* ---------------- PRACTICE TAB: ACTIVE QUESTION ---------------- */}
      {activeTab === 'practice' && quizStarted && !quizFinished && activeQ && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => {
                  voice.stop();
                  setQuizStarted(false);
                }}
                className="font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0B4DBB] cursor-pointer"
              >
                ← Change Topic
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {currentIdx + 1} / {quizItems.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeQ.workTitle}</span>
            </div>

            <div className="flex items-center gap-2">
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (voice.isSpeaking) voice.stop();
                    else {
                      voice.speak(
                        `${activeQ.question}. ${activeQ.shuffledOptions.map((o, i) => `Option ${OPTION_LETTERS[i]}: ${o}`).join('. ')}`,
                        activeQ.quizId
                      );
                    }
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {voice.isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{voice.isSpeaking ? 'Stop' : 'Read'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveQuestionFlashcard(activeQ)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span className="hidden sm:inline">Save Card</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#0B4DBB] transition-all"
              style={{ width: `${((currentIdx + 1) / quizItems.length) * 100}%` }}
            />
          </div>

          <h2 className="text-lg sm:text-xl font-semibold leading-relaxed text-slate-900 dark:text-white">
            {activeQ.question}
          </h2>

          <div className="space-y-3">
            {activeQ.shuffledOptions.map((opt, idx) => {
              const selected = answers[activeQ.quizId];
              const hasAnswered = typeof selected === 'number';
              const isSelected = selected === idx;
              const isCorrect = idx === activeQ.shuffledAnswerIndex;
              const reveal = quizMode === 'study' && hasAnswered;

              let style =
                'border-slate-200 dark:border-slate-700 hover:border-slate-400 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';
              if (reveal) {
                if (isCorrect) {
                  style =
                    'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100';
                } else if (isSelected && !isCorrect) {
                  style =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100';
                }
              } else if (isSelected) {
                style =
                  'border-[#0B4DBB] bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-white';
              }

              return (
                <button
                  key={`${activeQ.quizId}-${idx}`}
                  type="button"
                  disabled={reveal}
                  onClick={() => setAnswers((prev) => ({ ...prev, [activeQ.quizId]: idx }))}
                  className={`w-full min-h-[52px] rounded-xl border p-4 text-left flex items-start gap-3 transition-colors ${reveal ? 'cursor-default' : 'cursor-pointer'} ${style}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      reveal && isCorrect
                        ? 'bg-emerald-600 text-white'
                        : reveal && isSelected && !isCorrect
                          ? 'bg-rose-600 text-white'
                          : isSelected
                            ? 'bg-[#0B4DBB] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="text-sm sm:text-base leading-snug pt-0.5 flex-1">{opt}</span>
                  {reveal && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  {reveal && isSelected && !isCorrect && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {quizMode === 'study' && typeof answers[activeQ.quizId] === 'number' && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 p-4 text-sm text-slate-800 dark:text-blue-100 leading-relaxed">
              <span className="font-bold text-[#0B4DBB] dark:text-blue-300">Explanation: </span>
              {activeQ.explanation}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>

            {currentIdx < quizItems.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="min-h-[44px] px-5 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-sm font-bold cursor-pointer"
              >
                Next Question
              </button>
            ) : (
              <button
                type="button"
                onClick={finishQuiz}
                className="min-h-[44px] px-5 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-sm font-bold cursor-pointer"
              >
                Finish &amp; See Corrections
              </button>
            )}
          </div>
        </section>
      )}

      {/* ---------------- PRACTICE TAB: RESULTS & CORRECTIONS ---------------- */}
      {activeTab === 'practice' && quizStarted && quizFinished && (
        <section className="space-y-6 max-w-4xl">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <p className="text-xs font-semibold text-[#0B4DBB] dark:text-blue-400">
                2026 Literature Practice Complete
              </p>
              <h2 className="mt-1 font-mono tabular-nums text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                {quizCorrectCount} / {quizItems.length} ({quizPct}%)
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {quizPct >= 80
                  ? 'Excellent mastery of the 2026 JAMB literature texts.'
                  : quizPct >= 50
                    ? 'Solid progress — review the corrections below and save weak points to flashcards.'
                    : 'Re-read the study guides for your missed texts and retry.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {quizCorrectCount < quizItems.length && (
                <button
                  type="button"
                  onClick={handleRetryMissed}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Missed ({quizItems.length - quizCorrectCount})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setQuizStarted(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                New Practice
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {quizItems.map((q, idx) => {
              const userAns = answers[q.quizId];
              const isCorrect = userAns === q.shuffledAnswerIndex;
              return (
                <div
                  key={q.quizId}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Q{idx + 1} · {q.workTitle}
                    </span>
                    <span
                      className={`font-bold ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCorrect ? 'Correct' : typeof userAns === 'number' ? 'Incorrect' : 'Skipped'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                    {q.question}
                  </p>
                  <div className="text-xs sm:text-sm space-y-1">
                    {typeof userAns === 'number' && !isCorrect && (
                      <p className="text-rose-700 dark:text-rose-300">
                        Your answer: {OPTION_LETTERS[userAns]}. {q.shuffledOptions[userAns]}
                      </p>
                    )}
                    <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      Correct: {OPTION_LETTERS[q.shuffledAnswerIndex]}.{' '}
                      {q.shuffledOptions[q.shuffledAnswerIndex]}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                      {q.explanation}
                    </p>
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleSaveQuestionFlashcard(q)}
                      className="text-xs font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Save to Flashcards</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
