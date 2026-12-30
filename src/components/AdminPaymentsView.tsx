import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { OPAY_DETAILS, PaymentSubmission } from '../types/cbt';

interface AdminPaymentsViewProps {
  payments: PaymentSubmission[];
  onRefresh: () => Promise<void>;
  onLoadReceipt: (paymentId: string) => Promise<string | null>;
  onDecide: (
    payment: PaymentSubmission,
    decision: 'approved' | 'rejected',
    adminNote: string
  ) => Promise<void>;
}

export const AdminPaymentsView: React.FC<AdminPaymentsViewProps> = ({
  payments,
  onRefresh,
  onLoadReceipt,
  onDecide,
}) => {
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [receiptCache, setReceiptCache] = useState<Record<string, string>>({});
  const [viewingPayment, setViewingPayment] = useState<PaymentSubmission | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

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

  const handleViewReceipt = async (p: PaymentSubmission) => {
    setReceiptError(null);
    setViewingPayment(p);
    if (receiptCache[p.id]) {
      return;
    }
    setLoadingReceiptId(p.id);
    try {
      const dataUrl = await onLoadReceipt(p.id);
      if (dataUrl) {
        setReceiptCache((prev) => ({ ...prev, [p.id]: dataUrl }));
      } else {
        setReceiptError('No receipt photo could be loaded for this submission.');
      }
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Failed to load receipt photo.');
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const handleDecision = async (p: PaymentSubmission, decision: 'approved' | 'rejected') => {
    setBusyId(p.id);
    try {
      const note =
        decision === 'approved'
          ? 'Verified OPay transfer of ₦3,000.'
          : 'Transfer receipt could not be verified. Please double-check and resubmit.';
      await onDecide(p, decision, note);
      if (viewingPayment?.id === p.id) {
        setViewingPayment(null);
      }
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
              className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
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

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {p.hasReceipt && (
                  <button
                    type="button"
                    onClick={() => handleViewReceipt(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B4DBB]/40 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 text-[#0B4DBB] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Receipt
                  </button>
                )}

                {p.status === 'pending' ? (
                  <>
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
                  </>
                ) : (
                  <span
                    className={`text-xs font-bold capitalize px-2 ${
                      p.status === 'approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {p.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Receipt Preview & Quick Verification Modal */}
      {viewingPayment && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingPayment(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  Receipt · {viewingPayment.senderName}
                </h2>
                <p className="text-xs font-mono text-[#0B4DBB] dark:text-blue-400 truncate">
                  Ref: {viewingPayment.reference} · ₦{viewingPayment.amount.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPayment(null)}
                aria-label="Close receipt preview"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center min-h-[260px]">
              {loadingReceiptId === viewingPayment.id ? (
                <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0B4DBB]" />
                  <p className="text-xs font-medium">Loading receipt photo...</p>
                </div>
              ) : receiptCache[viewingPayment.id] ? (
                <img
                  src={receiptCache[viewingPayment.id]}
                  alt={`Payment receipt from ${viewingPayment.senderName}`}
                  className="max-h-[60dvh] w-auto rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white"
                />
              ) : (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium text-center">
                  {receiptError || 'No receipt photo available.'}
                </p>
              )}
            </div>

            <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                <p>
                  <span className="font-semibold">Student Email:</span> {viewingPayment.userEmail}
                </p>
                {viewingPayment.note && (
                  <p>
                    <span className="font-semibold">Note:</span> {viewingPayment.note}
                  </p>
                )}
              </div>

              {viewingPayment.status === 'pending' && (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === viewingPayment.id}
                    onClick={() => handleDecision(viewingPayment, 'rejected')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={busyId === viewingPayment.id}
                    onClick={() => handleDecision(viewingPayment, 'approved')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {busyId === viewingPayment.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Approve & Unlock
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
