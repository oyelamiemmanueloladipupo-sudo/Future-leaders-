import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Plus,
  RotateCw,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FlashcardItem, MANDATORY_SUBJECT, OPTIONAL_SUBJECTS } from '../types/cbt';

interface FlashcardsViewProps {
  cards: FlashcardItem[];
  onCreateBatch: (
    cards: Array<{ subject: string; topic: string; front: string; back: string; sourceYear: string }>
  ) => Promise<void>;
  onToggleMastered: (card: FlashcardItem) => Promise<void>;
  onDelete: (cardId: string) => Promise<void>;
  voice: {
    isSupported: boolean;
    isSpeaking: boolean;
    activeId: string | null;
    speak: (text: string, id?: string) => void;
    stop: () => void;
  };
}

const ALL_SUBJECTS = [MANDATORY_SUBJECT, ...OPTIONAL_SUBJECTS];

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  cards,
  onCreateBatch,
  onToggleMastered,
  onDelete,
  voice,
}) => {
  const [aiSubject, setAiSubject] = useState<string>('Use of English');
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genSuccess, setGenSuccess] = useState<string | null>(null);

  const [showManual, setShowManual] = useState(false);
  const [manualSubject, setManualSubject] = useState('Use of English');
  const [manualTopic, setManualTopic] = useState('');
  const [manualFront, setManualFront] = useState('');
  const [manualBack, setManualBack] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const [filterSubject, setFilterSubject] = useState('ALL');
  const [filterMastery, setFilterMastery] = useState<'all' | 'review' | 'mastered'>('all');
  const [studyIndex, setStudyIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [shuffleOrder, setShuffleOrder] = useState(false);

  const deck = useMemo(() => {
    const filtered = cards.filter((c) => {
      if (filterSubject !== 'ALL' && c.subject !== filterSubject) return false;
      if (filterMastery === 'mastered' && !c.mastered) return false;
      if (filterMastery === 'review' && c.mastered) return false;
      return true;
    });
    if (!shuffleOrder) return filtered;
    return [...filtered].sort((a, b) => a.front.localeCompare(b.back));
  }, [cards, filterMastery, filterSubject, shuffleOrder]);

  const activeCard = deck[Math.min(studyIndex, Math.max(0, deck.length - 1))] ?? null;
  const masteredCount = cards.filter((c) => c.mastered).length;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) {
      setGenError('Enter a topic or key concept to generate flashcards.');
      return;
    }
    setGenerating(true);
    setGenError(null);
    setGenSuccess(null);
    try {
      const res = await fetch('/api/flashcards/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: aiSubject,
          topic: aiTopic.trim(),
          count: aiCount,
        }),
      });
      const data = (await res.json()) as {
        cards?: Array<{
          subject: string;
          topic: string;
          front: string;
          back: string;
          sourceYear: string;
        }>;
        error?: string;
      };
      if (!res.ok || !data.cards || data.cards.length === 0) {
        throw new Error(data.error || 'Could not generate flashcards.');
      }
      await onCreateBatch(data.cards);
      setGenSuccess(`Added ${data.cards.length} flashcards for "${aiTopic.trim()}".`);
      setAiTopic('');
      setStudyIndex(0);
      setIsFlipped(false);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Flashcard generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFront.trim() || !manualBack.trim()) return;
    setSavingManual(true);
    try {
      await onCreateBatch([
        {
          subject: manualSubject,
          topic: manualTopic.trim() || 'Key Concept',
          front: manualFront.trim(),
          back: manualBack.trim(),
          sourceYear: 'Custom',
        },
      ]);
      setManualFront('');
      setManualBack('');
      setManualTopic('');
      setShowManual(false);
    } finally {
      setSavingManual(false);
    }
  };

  const handleReadCard = () => {
    if (!activeCard) return;
    const text = isFlipped
      ? `Answer: ${activeCard.back}`
      : `${activeCard.subject}. ${activeCard.front}`;
    voice.speak(text, `fc-${activeCard.id}`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Flashcard Generator & Study Deck
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Generate crisp key terms and formulas for any JAMB topic, flip to test recall, and track mastery.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          {masteredCount} mastered / {cards.length} total cards
        </div>
      </div>

      {/* Generator Panel */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0B4DBB] dark:text-blue-400" />
            <span>Generate Key Term Flashcards</span>
          </h2>
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B4DBB] dark:text-blue-400 hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showManual ? 'Hide Manual Form' : 'Add Manually'}</span>
          </button>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <select
            value={aiSubject}
            onChange={(e) => setAiSubject(e.target.value)}
            className="sm:col-span-3 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
          >
            {ALL_SUBJECTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <input
            type="text"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder="e.g. Organic Chemistry, Concords, Elasticity..."
            className="sm:col-span-5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
          />

          <select
            value={aiCount}
            onChange={(e) => setAiCount(Number(e.target.value))}
            className="sm:col-span-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
          >
            <option value={5}>5 cards</option>
            <option value={8}>8 cards</option>
            <option value={12}>12 cards</option>
          </select>

          <button
            type="submit"
            disabled={generating}
            className="sm:col-span-2 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap px-4"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Generate</span>}
          </button>
        </form>

        {genError && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">{genError}</p>
        )}
        {genSuccess && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {genSuccess}
          </p>
        )}

        {showManual && (
          <form
            onSubmit={handleAddManual}
            className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={manualSubject}
                onChange={(e) => setManualSubject(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              >
                {ALL_SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="text"
                value={manualTopic}
                onChange={(e) => setManualTopic(e.target.value)}
                placeholder="Sub-topic (optional)"
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <input
              type="text"
              value={manualFront}
              onChange={(e) => setManualFront(e.target.value)}
              placeholder="Front: Term, question, or formula prompt"
              required
              maxLength={500}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-white"
            />
            <textarea
              value={manualBack}
              onChange={(e) => setManualBack(e.target.value)}
              placeholder="Back: Answer, definition, or explanation"
              required
              maxLength={1000}
              rows={2}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={savingManual}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              {savingManual && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Flashcard
            </button>
          </form>
        )}
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            {(['all', 'review', 'mastered'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setFilterMastery(m);
                  setStudyIndex(0);
                  setIsFlipped(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  filterMastery === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'review' ? 'Needs Review' : m}
              </button>
            ))}
          </div>

          <select
            value={filterSubject}
            onChange={(e) => {
              setFilterSubject(e.target.value);
              setStudyIndex(0);
              setIsFlipped(false);
            }}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Subjects</option>
            {ALL_SUBJECTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShuffleOrder((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
            shuffleOrder
              ? 'border-[#0B4DBB] bg-blue-50 dark:bg-blue-950/50 text-[#0B4DBB] dark:text-blue-300'
              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Shuffle className="w-3.5 h-3.5" />
          Shuffle
        </button>
      </div>

      {/* Interactive Flip Card Stage */}
      {!activeCard ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
          <Layers className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            No flashcards in this deck yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generate a topic deck above, add a card manually, or save missed questions from exam corrections.
          </p>
        </div>
      ) : (
        <section className="max-w-2xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              Card {Math.min(studyIndex, deck.length - 1) + 1} of {deck.length}
            </span>
            <span>
              {activeCard.subject} · {activeCard.topic}
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => setIsFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setIsFlipped((f) => !f);
              }
            }}
            className="perspective-1000 w-full cursor-pointer select-none"
          >
            <div
              className={`relative w-full min-h-[260px] transition-transform duration-500 transform-style-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-8 flex flex-col justify-between shadow-sm">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-[#0B4DBB] dark:text-blue-400">Prompt</span>
                  <span>{activeCard.sourceYear}</span>
                </div>
                <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white text-center leading-snug">
                  {activeCard.front}
                </p>
                <div className="text-center text-xs text-slate-400 inline-flex items-center justify-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Tap card to reveal answer</span>
                </div>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-[#0B4DBB] text-white p-8 flex flex-col justify-between shadow-sm">
                <div className="flex items-center justify-between text-xs text-blue-200">
                  <span className="font-semibold">Answer & Tip</span>
                  <span>{activeCard.topic}</span>
                </div>
                <p className="text-base sm:text-lg font-medium text-white text-center leading-relaxed">
                  {activeCard.back}
                </p>
                <div className="text-center text-xs text-blue-200 inline-flex items-center justify-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Tap to flip back</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setStudyIndex((i) => (i > 0 ? i - 1 : deck.length - 1));
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudyIndex((i) => (i < deck.length - 1 ? i + 1 : 0));
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={handleReadCard}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  {voice.isSpeaking && voice.activeId === `fc-${activeCard.id}` ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  <span>Read</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleMastered(activeCard)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer ${
                  activeCard.mastered
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{activeCard.mastered ? 'Mastered' : 'Mark Mastered'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDelete(activeCard.id);
                  setStudyIndex(0);
                  setIsFlipped(false);
                }}
                className="p-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                aria-label="Delete flashcard"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
