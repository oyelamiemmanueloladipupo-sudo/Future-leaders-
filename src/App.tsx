import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Layers,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import {
  ActiveExamSession,
  AppView,
  EXAM_DURATION_SECONDS,
  ExamResultRecord,
  FlashcardItem,
  FREE_TRIAL_EXAM_LIMIT,
  MANDATORY_SUBJECT,
  PaymentSubmission,
  ReviewItem,
  UserProfile,
  YearSelection,
} from './types/cbt';
import {
  auth,
  cacheUserProfile,
  createFlashcardsBatch,
  db,
  decidePayment,
  deleteExamResult,
  ensureUserProfile,
  fetchAllPaymentsForAdmin,
  fetchExamResults,
  fetchFlashcards,
  fetchPaymentReceipt,
  fetchUserPayments,
  handleFirestoreError,
  isAdminUser,
  isTransientNetworkError,
  OperationType,
  reconnectFirestoreNetwork,
  removeFlashcard,
  saveExamResult,
  signInWithGoogle,
  signOutUser,
  submitOpayPayment,
  testConnection,
  updateFlashcardMastery,
  updateUserPreferences,
} from './lib/firebase';
import { fetchAIBoostQuestions, generateExamQuestions } from './lib/questionBank';
import { evaluateExamSession } from './lib/scoring';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WelcomeScreen } from './components/WelcomeScreen';
import { AuthGate } from './components/AuthGate';
import { PaymentGate } from './components/PaymentGate';
import { Dashboard } from './components/Dashboard';
import { CBTExamRoom } from './components/CBTExamRoom';
import { OfflineIndicator } from './components/OfflineIndicator';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch {
      await new Promise((r) => setTimeout(r, 350));
      return await importer();
    }
  });
}

const ResultsAndAnalytics = lazyWithRetry(() =>
  import('./components/ResultsAndAnalytics').then((m) => ({ default: m.ResultsAndAnalytics }))
);
const AnalyticsHub = lazyWithRetry(() =>
  import('./components/AnalyticsHub').then((m) => ({ default: m.AnalyticsHub }))
);
const FlashcardsView = lazyWithRetry(() =>
  import('./components/FlashcardsView').then((m) => ({ default: m.FlashcardsView }))
);
const ProfileView = lazyWithRetry(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const AdminPaymentsView = lazyWithRetry(() =>
  import('./components/AdminPaymentsView').then((m) => ({ default: m.AdminPaymentsView }))
);
const LiteratureHub = lazyWithRetry(() =>
  import('./components/LiteratureHub').then((m) => ({ default: m.LiteratureHub }))
);

function ViewFallback() {
  return (
    <div className="min-h-[40dvh] flex flex-col items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-[#0B4DBB]" />
      <p className="text-xs font-medium">Loading view...</p>
    </div>
  );
}

const DARK_MODE_KEY = 'fl_cbt_dark_mode';

function CBTAppContent() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [view, setView] = useState<AppView>('dashboard');
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [adminPayments, setAdminPayments] = useState<PaymentSubmission[]>([]);
  const [results, setResults] = useState<ExamResultRecord[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);
  const [activeResult, setActiveResult] = useState<ExamResultRecord | null>(null);
  const [startingExam, setStartingExam] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [showPaymentScreen, setShowPaymentScreen] = useState(false);
  const [trialUsedOffset, setTrialUsedOffset] = useState(0);
  const authGenRef = useRef(0);

  const voice = useVoiceAssistant();
  const isAdmin = isAdminUser(firebaseUser);
  const hasFullAccess = Boolean(
    isAdmin || profile?.subscriptionStatus === 'active'
  );
  const trialExamsUsed = Math.max(results.length, trialUsedOffset);
  const trialExamsRemaining = Math.max(0, FREE_TRIAL_EXAM_LIMIT - trialExamsUsed);
  const isTrialUser = !hasFullAccess;

  // Hydrate persisted trial exam count for the current signed-in user
  const activeUid = firebaseUser?.uid;
  useEffect(() => {
    if (!activeUid) {
      setTrialUsedOffset(0);
      setShowPaymentScreen(false);
      return;
    }
    try {
      const saved = Number(localStorage.getItem(`fl_cbt_trial_used_${activeUid}`) || '0');
      setTrialUsedOffset(Number.isFinite(saved) ? saved : 0);
    } catch {
      setTrialUsedOffset(0);
    }
  }, [activeUid]);

  const recordTrialExamCompleted = useCallback(
    (uidToRecord: string, nextCount: number) => {
      setTrialUsedOffset((prev) => {
        const merged = Math.max(prev, nextCount);
        try {
          localStorage.setItem(`fl_cbt_trial_used_${uidToRecord}`, String(merged));
        } catch {
          // Ignore storage error
        }
        return merged;
      });
    },
    []
  );

  // Sync Tailwind dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  // Test Firestore connection once on boot and reconnect automatically when back online
  useEffect(() => {
    testConnection();
    const handleOnline = () => {
      reconnectFirestoreNetwork();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Auth listener (guarded by generation counter so stale responses from a signed-out user never overwrite the new account)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const gen = ++authGenRef.current;
      setFirebaseUser(user);
      setAuthError(null);
      setShowPaymentScreen(false);
      setStatusBanner(null);

      if (!user) {
        setProfile(null);
        setPayments([]);
        setAdminPayments([]);
        setResults([]);
        setFlashcards([]);
        setActiveExam(null);
        setActiveResult(null);
        setDataLoading(false);
        setAuthReady(true);
        return;
      }

      setDataLoading(true);
      try {
        const profilePromise = ensureUserProfile(user);
        const paymentsPromise = fetchUserPayments(user.uid).catch((err) => {
          if (authGenRef.current === gen && !isTransientNetworkError(err)) {
            console.error('Failed loading payments:', err);
          }
          return [] as PaymentSubmission[];
        });
        const resultsPromise = fetchExamResults(user.uid).catch((err) => {
          if (authGenRef.current === gen && !isTransientNetworkError(err)) {
            console.error('Failed loading results:', err);
          }
          return [] as ExamResultRecord[];
        });
        const cardsPromise = fetchFlashcards(user.uid).catch((err) => {
          if (authGenRef.current === gen && !isTransientNetworkError(err)) {
            console.error('Failed loading flashcards:', err);
          }
          return [] as FlashcardItem[];
        });
        const adminPromise = isAdminUser(user)
          ? fetchAllPaymentsForAdmin().catch((err) => {
              if (authGenRef.current === gen && !isTransientNetworkError(err)) {
                console.error('Failed loading admin payments:', err);
              }
              return [] as PaymentSubmission[];
            })
          : null;

        // Render dashboard as soon as user profile resolves
        const userProf = await profilePromise;
        if (authGenRef.current !== gen || auth.currentUser?.uid !== user.uid) {
          return;
        }
        setProfile(userProf);
        setDataLoading(false);
        setAuthReady(true);

        // Hydrate secondary collections in parallel without blocking initial view
        const [userPays, userResults, userCards, allPays] = await Promise.all([
          paymentsPromise,
          resultsPromise,
          cardsPromise,
          adminPromise,
        ]);
        if (authGenRef.current !== gen || auth.currentUser?.uid !== user.uid) {
          return;
        }
        setPayments(userPays);
        setResults(userResults);
        setFlashcards(userCards);
        setAdminPayments(allPays ?? []);
      } catch (err) {
        if (authGenRef.current !== gen) {
          return;
        }
        console.error('Failed loading user data:', err);
        setAuthError(err instanceof Error ? err.message : 'Unable to load account data.');
        setDataLoading(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time subscription status sync (unlocks immediately once approved by owner)
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid || auth.currentUser?.uid !== uid) return;
    let active = true;
    const ref = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (!active || auth.currentUser?.uid !== uid) return;
        if (snap.exists()) {
          const updated = snap.data() as UserProfile;
          cacheUserProfile(updated);
          setProfile(updated);
        }
      },
      (error) => {
        // Ignore expected listener teardown errors during sign-out or account switch
        if (!active || !auth.currentUser || auth.currentUser.uid !== uid) {
          return;
        }
        if (isTransientNetworkError(error)) {
          return;
        }
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authReady, uid]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up was blocked by your browser. Allow pop-ups for this site and try again.');
        return;
      }
      if (code === 'auth/network-request-failed') {
        setAuthError('Network error during sign-in. Check your internet connection and try again.');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setAuthError('This domain is not authorized for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorized domains.');
        return;
      }
      if (code === 'auth/internal-error') {
        setAuthError(
          'Google Sign-In could not complete (auth/internal-error). Check that this site domain is added under Firebase Console → Authentication → Settings → Authorized domains, allow pop-ups/third-party cookies, and try again.'
        );
        return;
      }
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    }
  };

  const handleSignOut = async () => {
    voice.stop();
    // Invalidate pending loads and unmount active Firestore listeners BEFORE revoking auth token
    authGenRef.current += 1;
    setFirebaseUser(null);
    setProfile(null);
    setPayments([]);
    setAdminPayments([]);
    setResults([]);
    setFlashcards([]);
    setActiveExam(null);
    setActiveResult(null);
    setShowPaymentScreen(false);
    setStatusBanner(null);
    setAuthError(null);
    setView('dashboard');

    await new Promise((resolve) => setTimeout(resolve, 60));
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign-out warning:', err);
    }
  };

  const handleSubmitPayment = async (payload: {
    senderName: string;
    reference: string;
    note: string;
    receiptImageData?: string;
  }) => {
    if (!firebaseUser) return;
    const created = await submitOpayPayment(firebaseUser, payload);
    setPayments((prev) => [created, ...prev]);
    setProfile((prev) => (prev ? { ...prev, subscriptionStatus: 'pending' } : prev));
  };

  const handleRefreshPayments = async () => {
    if (!firebaseUser) return;
    const userPays = await fetchUserPayments(firebaseUser.uid);
    setPayments(userPays);
  };

  const handleRefreshAdminPayments = async () => {
    if (!isAdmin) return;
    const allPays = await fetchAllPaymentsForAdmin();
    setAdminPayments(allPays);
  };

  const handleAdminDecide = async (
    payment: PaymentSubmission,
    decision: 'approved' | 'rejected',
    adminNote: string
  ) => {
    await decidePayment(payment, decision, adminNote);
    setAdminPayments((prev) =>
      prev.map((p) => (p.id === payment.id ? { ...p, status: decision, adminNote } : p))
    );
  };

  const handleStartExam = async (config: {
    optionalSubjects: [string, string, string];
    selectedYear: YearSelection;
    useAIBoost: boolean;
  }) => {
    if (!hasFullAccess && trialExamsRemaining <= 0) {
      setShowPaymentScreen(true);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    setStartingExam(true);
    setStatusBanner(null);
    try {
      const subjects: [string, string, string, string] = [
        MANDATORY_SUBJECT,
        ...config.optionalSubjects,
      ];
      let aiQuestions: ActiveExamSession['questions'] = [];
      if (config.useAIBoost) {
        const boost = await fetchAIBoostQuestions(subjects, config.selectedYear, 5);
        aiQuestions = boost.questions;
        if (boost.warning) {
          setStatusBanner(boost.warning);
        }
      }
      const questions = generateExamQuestions(
        config.optionalSubjects,
        config.selectedYear,
        aiQuestions
      );
      setActiveExam({
        id: `exam_${Date.now()}`,
        selectedYear: config.selectedYear,
        subjects,
        questions,
        answers: {},
        flagged: {},
        startedAtMs: Date.now(),
        durationSeconds: EXAM_DURATION_SECONDS,
        remainingSeconds: EXAM_DURATION_SECONDS,
      });
      setView('exam');
      window.scrollTo({ top: 0, behavior: 'instant' });
    } finally {
      setStartingExam(false);
    }
  };

  const handleAnswer = useCallback((questionId: string, optionIndex: number | null) => {
    setActiveExam((prev) => {
      if (!prev) return prev;
      const nextAnswers = { ...prev.answers };
      if (optionIndex === null) delete nextAnswers[questionId];
      else nextAnswers[questionId] = optionIndex;
      return { ...prev, answers: nextAnswers };
    });
  }, []);

  const handleToggleFlag = useCallback((questionId: string) => {
    setActiveExam((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        flagged: { ...prev.flagged, [questionId]: !prev.flagged[questionId] },
      };
    });
  }, []);

  const handleTickSecond = useCallback(() => {
    setActiveExam((prev) => {
      if (!prev) return prev;
      if (prev.remainingSeconds <= 0) return prev;
      return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
    });
  }, []);

  const handleSubmitExam = useCallback(
    async (timeUsedSeconds: number) => {
      if (!activeExam || !firebaseUser) return;
      const computed = evaluateExamSession(firebaseUser.uid, activeExam, timeUsedSeconds);
      setActiveExam(null);
      setActiveResult({
        ...computed,
        createdAtIso: new Date().toISOString(),
      });
      setView('results');
      window.scrollTo({ top: 0, behavior: 'instant' });

      const nextResultCount = Math.max(results.length, trialUsedOffset) + 1;
      if (!hasFullAccess) {
        recordTrialExamCompleted(firebaseUser.uid, nextResultCount);
      }

      try {
        const saved = await saveExamResult(firebaseUser.uid, computed);
        setResults((prev) => [saved, ...prev]);
        setActiveResult(saved);
      } catch (err) {
        console.error('Could not save result:', err);
      }
    },
    [activeExam, firebaseUser, hasFullAccess, recordTrialExamCompleted, results.length, trialUsedOffset]
  );

  const handleSaveFlashcardFromReview = async (item: ReviewItem) => {
    if (!firebaseUser) return;
    const LETTERS = ['A', 'B', 'C', 'D'];
    const created = await createFlashcardsBatch(firebaseUser.uid, [
      {
        subject: item.subject,
        topic: item.topic,
        front: item.question,
        back: `${LETTERS[item.correctIndex]}. ${item.options[item.correctIndex]} — ${item.explanation}`,
        sourceYear: String(item.year),
      },
    ]);
    setFlashcards((prev) => [...created, ...prev]);
  };

  const handleCreateFlashcardsBatch = async (
    cards: Array<{ subject: string; topic: string; front: string; back: string; sourceYear: string }>
  ) => {
    if (!firebaseUser) return;
    const created = await createFlashcardsBatch(firebaseUser.uid, cards);
    setFlashcards((prev) => [...created, ...prev]);
  };

  const handleToggleMastered = async (card: FlashcardItem) => {
    if (!firebaseUser) return;
    const nextMastered = !card.mastered;
    const nextCount = card.reviewCount + 1;
    await updateFlashcardMastery(firebaseUser.uid, card.id, nextMastered, nextCount);
    setFlashcards((prev) =>
      prev.map((c) =>
        c.id === card.id ? { ...c, mastered: nextMastered, reviewCount: nextCount } : c
      )
    );
  };

  const handleDeleteFlashcard = async (cardId: string) => {
    if (!firebaseUser) return;
    await removeFlashcard(firebaseUser.uid, cardId);
    setFlashcards((prev) => prev.filter((c) => c.id !== cardId));
  };

  const handleDeleteResult = async (resultId: string) => {
    if (!firebaseUser) return;
    if (!hasFullAccess) {
      setStatusBanner('Trial exam history cannot be deleted until your full package is active.');
      return;
    }
    await deleteExamResult(firebaseUser.uid, resultId);
    setResults((prev) => prev.filter((r) => r.id !== resultId));
  };

  const handleUpdateProfile = async (updates: {
    displayName: string;
    photoURL: string;
    targetScore: number;
    preferredSubjects: [string, string, string];
  }) => {
    if (!firebaseUser) return;
    await updateUserPreferences(firebaseUser.uid, updates);
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  // 1. Welcome Screen (always first screen with pure blue aesthetic)
  if (showWelcome) {
    return <WelcomeScreen onContinue={() => setShowWelcome(false)} />;
  }

  // 2. Loading Auth / Data Gate
  if (!authReady || dataLoading) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-slate-50 dark:bg-[#090F1D] text-slate-600 dark:text-slate-300 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#0B4DBB]" />
        <p className="text-sm font-medium">Loading Future Leaders CBT App...</p>
      </div>
    );
  }

  // 3. Authentication Gate
  if (!firebaseUser || !profile) {
    return <AuthGate onSignIn={handleSignIn} error={authError} />;
  }

  // 4. OPay ₦3,000 Payment Gate (shown when user clicks Upgrade, or automatically after 3 free trials unless reviewing past results/active exam)
  const viewingSavedOutcome = Boolean(
    activeExam || view === 'results' || view === 'analytics'
  );
  if (
    !hasFullAccess &&
    (showPaymentScreen || (trialExamsRemaining <= 0 && !viewingSavedOutcome))
  ) {
    return (
      <PaymentGate
        profile={profile}
        payments={payments}
        trialExamsRemaining={trialExamsRemaining}
        trialLimit={FREE_TRIAL_EXAM_LIMIT}
        hasPastResults={results.length > 0}
        onContinueTrial={() => setShowPaymentScreen(false)}
        onViewPastResults={() => {
          setShowPaymentScreen(false);
          setView('analytics');
        }}
        onSubmitPayment={handleSubmitPayment}
        onRefreshStatus={handleRefreshPayments}
        onSignOut={handleSignOut}
      />
    );
  }

  // 5. Fullscreen Distraction-Free Exam Room
  if (view === 'exam' && activeExam) {
    return (
      <CBTExamRoom
        session={activeExam}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onAnswer={handleAnswer}
        onToggleFlag={handleToggleFlag}
        onTickSecond={handleTickSecond}
        onSubmitExam={handleSubmitExam}
        onAbortExam={() => {
          setActiveExam(null);
          setView('dashboard');
        }}
        voice={voice}
      />
    );
  }

  const navItems: Array<{ id: AppView; label: string; shortLabel?: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Practice', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'literature', label: 'Literature', shortLabel: 'Lit 2026', icon: <BookMarked className="w-5 h-5" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'flashcards', label: 'Flashcards', shortLabel: 'Cards', icon: <Layers className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <UserIcon className="w-5 h-5" /> },
  ];
  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Payments', shortLabel: 'Admin', icon: <ShieldCheck className="w-5 h-5" /> });
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#090F1D] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Desktop & Mobile Top Navigation Header (3-zone contract) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Future Leaders CBT
          </button>

          {/* Zone 2: Desktop & Tablet Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = view === item.id || (view === 'results' && item.id === 'analytics');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0B4DBB] dark:text-blue-400 font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 lg:py-8 pb-24 md:pb-12">
        {(view === 'dashboard' || (view === 'exam' && !activeExam) || (view === 'admin' && !isAdmin)) && (
          <Dashboard
            profile={profile}
            results={results}
            flashcardsCount={flashcards.length}
            isTrialUser={isTrialUser}
            trialExamsRemaining={trialExamsRemaining}
            trialLimit={FREE_TRIAL_EXAM_LIMIT}
            onOpenPayment={() => {
              setShowPaymentScreen(true);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onStartExam={handleStartExam}
            onOpenResult={(r) => {
              setActiveResult(r);
              setView('results');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onNavigate={(dest) => setView(dest)}
            startingExam={startingExam}
            statusBanner={statusBanner}
          />
        )}

        <Suspense fallback={<ViewFallback />}>
          {view === 'literature' && (
            <LiteratureHub
              onCreateFlashcardsBatch={handleCreateFlashcardsBatch}
              voice={voice}
            />
          )}

          {view === 'results' && activeResult && (
            <ResultsAndAnalytics
              result={activeResult}
              darkMode={darkMode}
              onBack={() => setView('dashboard')}
              onSaveFlashcard={handleSaveFlashcardFromReview}
              voice={voice}
            />
          )}

          {(view === 'analytics' || (view === 'results' && !activeResult)) && (
            <AnalyticsHub
              results={results}
              darkMode={darkMode}
              onOpenResult={(r) => {
                setActiveResult(r);
                setView('results');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              onDeleteResult={handleDeleteResult}
            />
          )}

          {view === 'flashcards' && (
            <FlashcardsView
              cards={flashcards}
              onCreateBatch={handleCreateFlashcardsBatch}
              onToggleMastered={handleToggleMastered}
              onDelete={handleDeleteFlashcard}
              voice={voice}
            />
          )}

          {view === 'profile' && (
            <ProfileView
              profile={profile}
              isAdmin={isAdmin}
              payments={payments}
              trialExamsRemaining={trialExamsRemaining}
              trialLimit={FREE_TRIAL_EXAM_LIMIT}
              onOpenPayment={() => {
                setShowPaymentScreen(true);
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onUpdateProfile={handleUpdateProfile}
              onSignOut={handleSignOut}
              voice={voice}
            />
          )}

          {view === 'admin' && isAdmin && (
            <AdminPaymentsView
              payments={adminPayments}
              onRefresh={handleRefreshAdminPayments}
              onLoadReceipt={fetchPaymentReceipt}
              onDecide={handleAdminDecide}
            />
          )}
        </Suspense>
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe">
        <div
          className={`grid h-16 items-center ${
            navItems.length >= 6 ? 'grid-cols-6' : navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const active = view === item.id || (view === 'results' && item.id === 'analytics');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer px-0.5 ${
                  active
                    ? 'text-[#0B4DBB] dark:text-blue-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="text-[10px] tracking-tight whitespace-nowrap">
                  <span className="sm:hidden">{item.shortLabel ?? item.label}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CBTAppContent />
    </ErrorBoundary>
  );
}
