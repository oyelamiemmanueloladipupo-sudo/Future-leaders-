import {
  ActiveExamSession,
  ExamResultRecord,
  ReviewItem,
  SubjectBreakdownItem,
  TopicBreakdownItem,
  YearBreakdownItem,
} from '../types/cbt';
import { generateSafeId } from './firebase';

function getYearEra(year: number): string {
  if (year <= 2015) return '2010–2015';
  if (year <= 2020) return '2016–2020';
  return '2021–2026';
}

export function evaluateExamSession(
  userId: string,
  session: ActiveExamSession,
  timeUsedSeconds: number
): Omit<ExamResultRecord, 'createdAt' | 'createdAtIso'> {
  const subjectMap = new Map<
    string,
    { total: number; answered: number; correct: number; wrong: number; skipped: number }
  >();
  const topicMap = new Map<string, { subject: string; topic: string; total: number; correct: number }>();
  const yearMap = new Map<string, { era: string; total: number; correct: number }>();

  const reviews: ReviewItem[] = [];
  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;

  for (const q of session.questions) {
    const selected = session.answers[q.id];
    const isAnswered = typeof selected === 'number' && selected >= 0 && selected <= 3;
    const isCorrect = isAnswered && selected === q.answerIndex;

    if (!subjectMap.has(q.subject)) {
      subjectMap.set(q.subject, { total: 0, answered: 0, correct: 0, wrong: 0, skipped: 0 });
    }
    const sStat = subjectMap.get(q.subject)!;
    sStat.total += 1;

    if (isAnswered) {
      sStat.answered += 1;
      if (isCorrect) {
        sStat.correct += 1;
        correctCount += 1;
      } else {
        sStat.wrong += 1;
        wrongCount += 1;
      }
    } else {
      sStat.skipped += 1;
      skippedCount += 1;
    }

    const topicKey = `${q.subject}__${q.topic}`;
    if (!topicMap.has(topicKey)) {
      topicMap.set(topicKey, { subject: q.subject, topic: q.topic, total: 0, correct: 0 });
    }
    const tStat = topicMap.get(topicKey)!;
    tStat.total += 1;
    if (isCorrect) tStat.correct += 1;

    const era = getYearEra(q.year);
    if (!yearMap.has(era)) {
      yearMap.set(era, { era, total: 0, correct: 0 });
    }
    const yStat = yearMap.get(era)!;
    yStat.total += 1;
    if (isCorrect) yStat.correct += 1;

    reviews.push({
      questionId: q.id,
      subject: q.subject,
      topic: q.topic,
      year: q.year,
      question: q.question,
      options: [...q.options],
      selectedIndex: isAnswered ? selected : -1,
      correctIndex: q.answerIndex,
      isCorrect,
      explanation: q.explanation,
    });
  }

  const subjectBreakdown: SubjectBreakdownItem[] = session.subjects.map((subject) => {
    const stat = subjectMap.get(subject) || {
      total: 0,
      answered: 0,
      correct: 0,
      wrong: 0,
      skipped: 0,
    };
    const score = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
    const accuracy = score;
    return {
      subject,
      ...stat,
      score,
      accuracy,
    };
  });

  const jambScore = subjectBreakdown.reduce((sum, item) => sum + item.score, 0);
  const totalQuestions = session.questions.length;
  const answeredCount = correctCount + wrongCount;
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const topicBreakdown: TopicBreakdownItem[] = Array.from(topicMap.values())
    .map((t) => ({
      ...t,
      accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
    }))
    .sort((a, b) => a.accuracy - b.accuracy);

  const eraOrder = ['2010–2015', '2016–2020', '2021–2026'];
  const yearBreakdown: YearBreakdownItem[] = eraOrder
    .filter((era) => yearMap.has(era))
    .map((era) => {
      const y = yearMap.get(era)!;
      return {
        era,
        total: y.total,
        correct: y.correct,
        accuracy: y.total > 0 ? Math.round((y.correct / y.total) * 100) : 0,
      };
    });

  return {
    id: generateSafeId('res'),
    userId,
    selectedYear: session.selectedYear,
    subjects: [...session.subjects],
    totalQuestions,
    answeredCount,
    correctCount,
    wrongCount,
    skippedCount,
    jambScore,
    accuracy,
    durationSeconds: session.durationSeconds,
    timeUsedSeconds: Math.min(session.durationSeconds, Math.max(0, Math.round(timeUsedSeconds))),
    subjectBreakdown,
    topicBreakdown,
    yearBreakdown,
    reviews,
  };
}

export function formatTimeClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
