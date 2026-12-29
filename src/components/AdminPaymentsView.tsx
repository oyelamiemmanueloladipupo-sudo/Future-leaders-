import React, { useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { OPAY_DETAILS, PaymentSubmission } from '../types/cbt';

interface AdminPaymentsViewProps {
  payments: PaymentSubmission[];
  onRefresh: () => Promise<void>;
  onDecide: (
    payment: PaymentSubmission,
    decision: 'approved' | 'rejected',
    adminNote: string
  ) => Promise<void>;
}

export const AdminPaymentsView: React.FC<AdminPaymentsViewProps> = ({
  payments,
  onRefresh,
  onDecide,
}) => {
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const visible = payments.filter((p) => (filter === 'all' ? true : p.status === filter));
  const pendingCount = payments.filter((p) => p.status === 'pending').length;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleDecision = async (p: PaymentSubmission, decision: 'approved' | 'rejected') => {
    setBusyId(p.id);
    try {
      const note =
        decision === 'approved'
          ? 'Verified OPay transfer of ₦3,000.'
          : 'Transfer reference not found. Please verify and resubmit.';
      await onDecide(p, decision, note);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white inline-flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-[#0B4DBB] dark:text-blue-400" />
            <span>OPay Payment Approvals</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Account: {OPAY_DETAILS.accountNumber} · {OPAY_DETAILS.accountName} · ₦
            {OPAY_DETAILS.amount.toLocaleString()} package · {pendingCount} pending
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
              filter === tab
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No {filter === 'all' ? '' : filter} payment submissions right now.
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {visible.map((p) => (
            <div
              key={p.id}
              className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{p.senderName}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    · {p.userEmail}
                  </span>
                </div>
                <p className="font-mono text-xs font-semibold text-[#0B4DBB] dark:text-blue-400">
                  Ref: {p.reference} · ₦{p.amount.toLocaleString()} ({p.paymentMethod})
                </p>
                {p.note && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">Note: {p.note}</p>
                )}
              </div>

              {p.status === 'pending' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleDecision(p, 'approved')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {busyId === p.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Approve & Unlock
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleDecision(p, 'rejected')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              ) : (
                <span
                  className={`text-xs font-bold capitalize shrink-0 ${
                    p.status === 'approved'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {p.status}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
