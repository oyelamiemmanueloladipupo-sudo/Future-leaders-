import React, { useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Image as ImageIcon,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { OPAY_DETAILS, PaymentSubmission, UserProfile } from '../types/cbt';
import { compressReceiptImage } from '../lib/receiptImage';

interface PaymentGateProps {
  profile: UserProfile;
  payments: PaymentSubmission[];
  trialExamsRemaining?: number;
  trialLimit?: number;
  hasPastResults?: boolean;
  onContinueTrial?: () => void;
  onViewPastResults?: () => void;
  onSubmitPayment: (payload: {
    senderName: string;
    reference: string;
    note: string;
    receiptImageData?: string;
  }) => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const PaymentGate: React.FC<PaymentGateProps> = ({
  profile,
  payments,
  trialExamsRemaining = 0,
  trialLimit = 3,
  hasPastResults = false,
  onContinueTrial,
  onViewPastResults,
  onSubmitPayment,
  onRefreshStatus,
  onSignOut,
}) => {
  const [senderName, setSenderName] = useState(profile.displayName || '');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string>('');
  const [processingReceipt, setProcessingReceipt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setProcessingReceipt(true);
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptPreview(compressed);
      setReceiptName(file.name);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not process receipt photo.');
      setReceiptPreview(null);
      setReceiptName('');
    } finally {
      setProcessingReceipt(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClearReceipt = () => {
    setReceiptPreview(null);
    setReceiptName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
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
    if (!receiptPreview) {
      setFormError('Please upload a clear screenshot or photo of your transfer receipt.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitPayment({
        senderName,
        reference,
        note,
        receiptImageData: receiptPreview,
      });
      setReference('');
      setNote('');
      setReceiptPreview(null);
      setReceiptName('');
      setSuccessMsg('Payment details and receipt photo submitted. Your account will unlock once verified.');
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
            {trialExamsRemaining > 0
              ? `Free Trial Active · ${trialExamsRemaining} of ${trialLimit} exams left`
              : `Free Trial Complete (${trialLimit}/${trialLimit} used) · One-Time Registration`}
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            {trialExamsRemaining > 0
              ? 'Upgrade anytime for ₦3,000'
              : 'Your 3 free trial exams are complete — unlock full access for ₦3,000'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Hello {profile.displayName}.{' '}
            {trialExamsRemaining > 0
              ? `You still have ${trialExamsRemaining} free practice exam${trialExamsRemaining === 1 ? '' : 's'} left. Complete your one-time OPay transfer below whenever you are ready for unlimited access.`
              : `You have finished your ${trialLimit} free practice exams. Complete your one-time OPay transfer below to unlock unlimited 180-question 2-hour mock exams, instant scoring, detailed analytics, corrections, voice read-aloud, and flashcards.`}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {trialExamsRemaining > 0 && onContinueTrial && (
              <button
                type="button"
                onClick={onContinueTrial}
                className="inline-flex items-center justify-center rounded-xl border border-[#0B4DBB] text-[#0B4DBB] dark:text-blue-400 dark:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Continue Free Trial ({trialExamsRemaining} left)
              </button>
            )}
            {trialExamsRemaining === 0 && hasPastResults && onViewPastResults && (
              <button
                type="button"
                onClick={onViewPastResults}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Review My {trialLimit} Trial Results
              </button>
            )}
          </div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Transfer Receipt Photo / Screenshot
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReceiptChange}
                  className="sr-only"
                  id="receipt-photo-input"
                />

                {!receiptPreview ? (
                  <label
                    htmlFor="receipt-photo-input"
                    className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0B4DBB] dark:hover:border-blue-400 bg-slate-50 dark:bg-slate-950/60 px-4 py-6 text-center cursor-pointer transition-colors"
                  >
                    {processingReceipt ? (
                      <>
                        <Loader2 className="w-6 h-6 animate-spin text-[#0B4DBB]" />
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Compressing receipt photo...
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-[#0B4DBB] dark:text-blue-400" />
                        <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                          Tap to upload your OPay or bank receipt screenshot
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          JPG, PNG, or WebP · Automatically resized for fast upload
                        </span>
                      </>
                    )}
                  </label>
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 flex flex-col sm:flex-row sm:items-center gap-4">
                    <img
                      src={receiptPreview}
                      alt="Uploaded transfer receipt preview"
                      className="w-full sm:w-28 h-40 sm:h-28 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                        <ImageIcon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{receiptName || 'Receipt ready to upload'}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Make sure the ₦3,000 amount, date, and reference ID are visible so the admin can approve quickly.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          htmlFor="receipt-photo-input"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Change photo
                        </label>
                        <button
                          type="button"
                          onClick={handleClearReceipt}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || processingReceipt || isPending}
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
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5 inline-flex flex-wrap items-center gap-2">
                          <span>
                            ₦{p.amount.toLocaleString()} · {p.senderName}
                          </span>
                          {p.hasReceipt && (
                            <span className="inline-flex items-center gap-1 text-[#0B4DBB] dark:text-blue-400 font-semibold">
                              <ImageIcon className="w-3 h-3" />
                              Receipt attached
                            </span>
                          )}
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
