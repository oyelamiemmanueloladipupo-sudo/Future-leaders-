import React, { useMemo } from 'react';
import { ArrowRight, BarChart3, Clock, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExamResultRecord } from '../types/cbt';
import { formatTimeClock } from '../lib/scoring';

interface AnalyticsHubProps {
  results: ExamResultRecord[];
  darkMode: boolean;
  onOpenResult: (result: ExamResultRecord) => void;
  onDeleteResult: (resultId: string) => Promise<void>;
}

export const AnalyticsHub: React.FC<AnalyticsHubProps> = ({
  results,
  darkMode,
  onOpenResult,
  onDeleteResult,
}) => {
  const trendData = useMemo(() => {
    return [...results]
      .reverse()
      .map((r, idx) => ({
        attempt: `#${idx + 1}`,
        score: r.jambScore,
        accuracy: r.accuracy,
      }));
  }, [results]);

  const subjectAverages = useMemo(() => {
    const map = new Map<string, { totalScore: number; count: number; totalAcc: number }>();
    for (const r of results) {
      for (const s of r.subjectBreakdown) {
        const entry = map.get(s.subject) ?? { totalScore: 0, count: 0, totalAcc: 0 };
        entry.totalScore += s.score;
        entry.totalAcc += s.accuracy;
        entry.count += 1;
        map.set(s.subject, entry);
      }
    }
    return Array.from(map.entries())
      .map(([subject, v]) => ({
        subject,
        avgScore: Math.round(v.totalScore / v.count),
        attempts: v.count,
      }))
      .sort((a, b) => b.avgScore - a.avgScore);
  }, [results]);

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';

  if (results.length === 0) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
        <BarChart3 className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
        <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
          Performance Analytics
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Complete your first 2-hour CBT practice test to generate score trends, subject mastery
          reports, and full corrections history.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Performance Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Track your JAMB score progression, strongest subjects, and past exam corrections.
        </p>
      </div>

      {/* Score Trend Line Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Aggregate Score Trend (/400)
        </h2>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="attempt" stroke={axisColor} tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 400]} stroke={axisColor} tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  borderColor: tooltipBorder,
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#0B4DBB"
                strokeWidth={3}
                dot={{ r: 4, fill: '#0B4DBB' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Cumulative Subject Averages */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Cumulative Subject Averages
        </h2>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjectAverages.map((s) => (
            <div key={s.subject} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {s.subject}
                </span>
                <span className="font-mono tabular-nums font-bold text-[#0B4DBB] dark:text-blue-400">
                  {s.avgScore}% · {s.attempts} {s.attempts === 1 ? 'exam' : 'exams'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#0B4DBB] rounded-full"
                  style={{ width: `${Math.max(3, s.avgScore)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Exam History Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            All Practice Exam Reports
          </h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {results.map((r) => (
            <div
              key={r.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                    {r.jambScore}/400
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    · {r.accuracy}% accuracy · {r.selectedYear === 'ALL' ? '2010–2026 Mix' : r.selectedYear}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 truncate">
                  {r.subjects.join(' · ')}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <Clock className="w-3 h-3" />
                  <span>{formatTimeClock(r.timeUsedSeconds)}</span>
                  {r.createdAtIso && (
                    <>
                      <span>·</span>
                      <span>{new Date(r.createdAtIso).toLocaleDateString()}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenResult(r)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4DBB] hover:bg-[#093E99] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <span>View Report</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteResult(r.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  aria-label="Delete report"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
