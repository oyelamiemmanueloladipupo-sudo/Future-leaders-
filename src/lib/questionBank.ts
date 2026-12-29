import {
  ENGLISH_QUESTION_COUNT,
  EXAM_YEARS,
  MANDATORY_SUBJECT,
  OPTIONAL_QUESTION_COUNT,
  Question,
  YearSelection,
} from '../types/cbt';
import { BankSeedItem } from './bank/englishBank';
import {
  getSubjectQuestionPool,
  SUBJECT_POOL_TARGETS,
  TOTAL_QUESTION_POOL_SIZE,
} from './bank/largePoolBuilder';

export { getSubjectQuestionPool, SUBJECT_POOL_TARGETS, TOTAL_QUESTION_POOL_SIZE };

const HISTORY_STORAGE_KEY = 'fl_cbt_exam_nonce';
const SEEN_OFFSET_KEY = 'fl_cbt_seen_offsets';

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function getFreshSeed(): number {
  let nonce = 1;
  try {
    const prev = Number(localStorage.getItem(HISTORY_STORAGE_KEY) || '0');
    nonce = prev + 1;
    localStorage.setItem(HISTORY_STORAGE_KEY, String(nonce));
  } catch {
    nonce = Date.now() & 0xffff;
  }
  return (Date.now() ^ (nonce * 2654435761)) >>> 0;
}

function getAndAdvanceOffset(subject: string, needed: number, poolSize: number): number {
  try {
    const raw = localStorage.getItem(SEEN_OFFSET_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const current = map[subject] ?? 0;
    const next = (current + needed) % poolSize;
    map[subject] = next;
    localStorage.setItem(SEEN_OFFSET_KEY, JSON.stringify(map));
    return current % poolSize;
  } catch {
    return 0;
  }
}

function shuffleWithOptions(item: BankSeedItem, rng: () => number): {
  options: [string, string, string, string];
  answerIndex: number;
} {
  const indexed = item.options.map((text, originalIdx) => ({ text, originalIdx }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    options: [indexed[0].text, indexed[1].text, indexed[2].text, indexed[3].text],
    answerIndex: indexed.findIndex((x) => x.originalIdx === item.answerIndex),
  };
}

function assignYear(selectedYear: YearSelection, idx: number, rng: () => number): number {
  if (selectedYear !== 'ALL') {
    const numeric = Number(selectedYear);
    if (!Number.isNaN(numeric) && numeric >= 2010 && numeric <= 2026) {
      return numeric;
    }
  }
  const offset = Math.floor(rng() * EXAM_YEARS.length);
  return EXAM_YEARS[(idx + offset) % EXAM_YEARS.length];
}

// Fast O(needed) sampling from each subject's large pool (never blocks UI!)
export function generateExamQuestions(
  optionalSubjects: [string, string, string],
  selectedYear: YearSelection,
  aiBoostQuestions: Question[] = []
): Question[] {
  const seed = getFreshSeed();
  const rng = createRng(seed);
  const allSubjects = [MANDATORY_SUBJECT, ...optionalSubjects];
  const output: Question[] = [];

  for (const subject of allSubjects) {
    const needed = subject === MANDATORY_SUBJECT ? ENGLISH_QUESTION_COUNT : OPTIONAL_QUESTION_COUNT;
    const aiForSubject = aiBoostQuestions
      .filter((q) => q.subject === subject)
      .slice(0, Math.min(needed, 12));

    const remaining = needed - aiForSubject.length;
    const pool = getSubjectQuestionPool(subject);
    const startOffset = getAndAdvanceOffset(subject, remaining, pool.length);

    // Slice a fresh non-overlapping window from the 3,100-question pool, then shuffle it
    const picked: BankSeedItem[] = [];
    const stride = 7; // Coprime-ish stride for diverse topics across consecutive exams
    for (let i = 0; i < remaining; i++) {
      const idx = (startOffset + i * stride) % pool.length;
      picked.push(pool[idx]);
    }
    for (let i = picked.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [picked[i], picked[j]] = [picked[j], picked[i]];
    }

    const formattedAI: Question[] = aiForSubject.map((q, idx) => ({
      ...q,
      year: selectedYear === 'ALL' ? q.year : Number(selectedYear),
      id: `${subject.replace(/\s+/g, '')}_ai_${seed}_${idx}`,
    }));

    const formattedLocal: Question[] = picked.map((item, idx) => {
      const shuffled = shuffleWithOptions(item, rng);
      return {
        id: `${subject.replace(/\s+/g, '')}_${seed}_${idx}`,
        subject,
        topic: item.topic,
        year: assignYear(selectedYear, idx, rng),
        question: item.question,
        options: shuffled.options,
        answerIndex: shuffled.answerIndex,
        explanation: item.explanation,
        isAIGenerated: false,
      };
    });

    output.push(...formattedAI, ...formattedLocal);
  }

  return output;
}

export async function fetchAIBoostQuestions(
  subjects: [string, string, string, string],
  selectedYear: YearSelection,
  perSubjectCount = 5
): Promise<{ questions: Question[]; warning?: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 14000);
    const results = await Promise.allSettled(
      subjects.map(async (subject) => {
        const res = await fetch('/api/questions/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            subject,
            year: selectedYear,
            count: perSubjectCount,
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || `Request failed (${res.status})`);
        }
        const data = (await res.json()) as { questions?: Question[] };
        return data.questions ?? [];
      })
    );
    window.clearTimeout(timeoutId);

    const collected: Question[] = [];
    let failedCount = 0;
    for (const r of results) {
      if (r.status === 'fulfilled') {
        collected.push(...r.value);
      } else {
        failedCount += 1;
      }
    }

    return {
      questions: collected,
      warning:
        failedCount === subjects.length
          ? 'Fresh generator timed out — launched instantly using the 3,100-question bank.'
          : failedCount > 0
            ? 'Some subjects loaded from the 3,100-question bank.'
            : undefined,
    };
  } catch {
    return {
      questions: [],
      warning: 'Fresh generator unavailable — launched instantly using the 3,100-question bank.',
    };
  }
}
