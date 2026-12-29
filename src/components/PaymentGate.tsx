import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { OPAY_DETAILS, PaymentSubmission, UserProfile } from '../types/cbt';

interface PaymentGateProps {
  profile: UserProfile;
  payments: PaymentSubmission[];
  onSubmitPayment: (payload: {
    senderName: string;
    reference: string;
    note: string;
  }) => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const PaymentGate: React.FC<PaymentGateProps> = ({
  profile,
  payments,
  onSubmitPayment,
  onRefreshStatus,
  onSignOut,
}) => {
  const [senderName, setSenderName] = useState(profile.displayName || '');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const latestPayment = payments[0] || null;
  const isPending = profile.subscriptionStatus === 'pending' || latestPayment?.status === 'pending';
  const isRejected =
    profile.subscriptionStatus === 'rejected' && latestPayment?.status === 'rejected';

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(OPAY_DETAILS.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    if (senderName.trim().length < 2) {
      setFormError('Please enter the full name used on the OPay transfer.');
      return;
    }
    if (reference.trim().length < 4) {
      setFormError('Please enter your OPay transaction reference or session ID.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitPayment({ senderName, reference, note });
      setReference('');
      setNote('');
      setSuccessMsg('Payment details submitted. Your account will unlock once verified.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not submit payment proof.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090F1D] text-slate-900 dark:text-slate-100">
      {/* Compact top bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/src/assets/images/future_leaders_icon_1798189832369.jpg"
              alt="Future Leaders"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <span className="font-bold tracking-tight truncate">Future Leaders CBT App</span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#0B4DBB] dark:text-blue-400">
            Full Package Access · One-Time Payment
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Unlock all CBT features for ₦3,000
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Hello {profile.displayName}. Complete your one-time OPay transfer below to unlock
            180-question 2-hour mock exams (2010–2026), instant scoring, detailed analytics,
            corrections, voice read-aloud, and the flashcard generator.
          </p>
        </div>

        {/* Status Banner */}
        {isPending && (
          <div className="mt-6 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Payment pending verification
                </p>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  Reference: <span className="font-mono font-semibold">{latestPayment?.reference}</span>{' '}
                  · Sender: {latestPayment?.senderName}. We will unlock your account right after
                  confirming your ₦3,000 OPay transfer.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Check Status
            </button>
          </div>
        )}

        {isRejected && (
          <div className="mt-6 rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-5 flex items-start gap-3">
            <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-rose-900 dark:text-rose-200">
                Previous submission could not be verified
              </p>
              <p className="mt-1 text-xs text-rose-800 dark:text-rose-300">
                {latestPayment?.adminNote || 'Please double-check your transfer reference and resubmit below.'}
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* OPay Bank Details */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0B4DBB] text-white p-6 sm:p-7 shadow-sm">
            <div className="flex items-center gap-2.5 text-blue-100 text-xs font-semibold">
              <CreditCard className="w-4 h-4" />
              <span>Official Payment Account</span>
            </div>

            <div className="mt-5">
              <p className="text-xs text-blue-200">Amount to Pay</p>
              <p className="mt-1 text-4xl font-extrabold font-mono tabular-nums tracking-tight">
                {OPAY_DETAILS.currency}
                {OPAY_DETAILS.amount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-blue-100">{OPAY_DETAILS.packageName}</p>
            </div>

            <div className="mt-6 pt-6 border-t border-white/15 space-y-4">
              <div>
                <p className="text-xs text-blue-200">Bank / Wallet</p>
                <p className="mt-0.5 text-base font-bold">{OPAY_DETAILS.provider}</p>
              </div>

              <div>
                <p className="text-xs text-blue-200">Account Number</p>
                <div className="mt-1 flex items-center justify-between gap-3 rounded-xl bg-white/10 px-4 py-3">
                  <span className="font-mono tabular-nums text-xl font-bold tracking-wider">
                    {OPAY_DETAILS.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#0B4DBB] px-3 py-1.5 text-xs font-bold hover:bg-blue-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs text-blue-200">Account Name</p>
                <p className="mt-0.5 text-base font-bold">{OPAY_DETAILS.accountName}</p>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/15 space-y-2 text-xs text-blue-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-200 shrink-0" />
                <span>Unlimited 180-question exams (2010–2026)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-200 shrink-0" />
                <span>Instant scoring, corrections & analytics</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-200 shrink-0" />
                <span>Voice assistant, dark mode & flashcards</span>
              </div>
            </div>
          </div>

          {/* Proof Submission Form */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
            <div className="flex items-center gap-2.5 text-slate-900 dark:text-white">
              <ShieldCheck className="w-5 h-5 text-[#0B4DBB] dark:text-blue-400" />
              <h2 className="text-lg font-bold">Submit Transfer Confirmation</h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              After transferring ₦3,000 to {OPAY_DETAILS.accountNumber} ({OPAY_DETAILS.accountName}),
              fill in your receipt details below.
            </p>

            {formError && (
              <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}
            {successMsg && (
              <div className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Sender Name (on your OPay / Bank account)
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                  required
                  maxLength={120}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Transaction Reference / Session ID
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. 2612250192837465"
                  required
                  maxLength={100}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Optional Note (Phone number or bank name)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Sent from GTBank"
                  maxLength={300}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B4DBB]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || isPending}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] disabled:opacity-60 text-white px-5 py-3.5 text-sm font-semibold min-h-[48px] transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {isPending
                    ? 'Verification In Progress'
                    : submitting
                      ? 'Submitting...'
                      : 'I Have Paid ₦3,000 — Request Access'}
                </span>
              </button>
            </form>

            {payments.length > 0 && (
              <div className="mt-7 pt-6 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Submission History
                </h3>
                <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                          {p.reference}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                          ₦{p.amount.toLocaleString()} · {p.senderName}
                        </p>
                      </div>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          p.status === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : p.status === 'rejected'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {p.status === 'approved'
                          ? 'Approved'
                          : p.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
