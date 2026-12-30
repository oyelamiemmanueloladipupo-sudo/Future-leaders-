import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  memoryLocalCache,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ADMIN_EMAILS,
  ExamResultRecord,
  FlashcardItem,
  OPAY_DETAILS,
  PaymentSubmission,
  UserProfile,
} from '../types/cbt';

const app = initializeApp(firebaseConfig);

function createFirestoreDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        ignoreUndefinedProperties: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalAutoDetectLongPolling: true,
          ignoreUndefinedProperties: true,
          localCache: memoryLocalCache(),
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = createFirestoreDb();

export function isTransientNetworkError(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('network')
  );
}

export async function reconnectFirestoreNetwork(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await enableNetwork(db);
  } catch {
    // Firestore will continue retrying automatically when connectivity stabilizes
  }
}

const PROFILE_CACHE_PREFIX = 'fl_cbt_profile_';

export function cacheUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(`${PROFILE_CACHE_PREFIX}${profile.uid}`, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function readCachedUserProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (parsed && parsed.uid === uid && parsed.email) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isTransientNetworkError(error)) {
      // Transient connectivity issue — Firestore remains usable via local cache and auto-reconnects
      return;
    }
  }
}

export function isAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  const emailLower = user.email.toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase() === emailLower);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export function formatTimestampIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = Number((value as { seconds: number }).seconds);
    if (!Number.isNaN(secs)) return new Date(secs * 1000).toISOString();
  }
  return new Date().toISOString();
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  const fallbackProfile: UserProfile = readCachedUserProfile(user.uid) ?? {
    uid: sanitizeId(user.uid),
    email: (user.email || 'student@example.com').slice(0, 200),
    displayName: (user.displayName || 'Future Leader').slice(0, 120),
    photoURL: (user.photoURL || '').slice(0, 500),
    targetScore: 300,
    preferredSubjects: ['Mathematics', 'Physics', 'Chemistry'] as [string, string, string],
    subscriptionStatus: 'unpaid',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      cacheUserProfile(existing);
      return existing;
    }
  } catch (error) {
    if (isTransientNetworkError(error)) {
      return fallbackProfile;
    }
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  const profileData = {
    uid: sanitizeId(user.uid),
    email: (user.email || 'student@example.com').slice(0, 200),
    displayName: (user.displayName || 'Future Leader').slice(0, 120),
    photoURL: (user.photoURL || '').slice(0, 500),
    targetScore: 300,
    preferredSubjects: ['Mathematics', 'Physics', 'Chemistry'] as [string, string, string],
    subscriptionStatus: 'unpaid' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, profileData);
    const created: UserProfile = {
      ...profileData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    cacheUserProfile(created);
    return created;
  } catch (error) {
    if (isTransientNetworkError(error)) {
      return fallbackProfile;
    }
    handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
  }
}

export async function updateUserPreferences(
  userId: string,
  updates: {
    displayName: string;
    photoURL: string;
    targetScore: number;
    preferredSubjects: [string, string, string];
  }
): Promise<void> {
  const ref = doc(db, 'users', userId);
  try {
    await updateDoc(ref, {
      displayName: updates.displayName.trim().slice(0, 120) || 'Future Leader',
      photoURL: updates.photoURL.slice(0, 500),
      targetScore: Math.min(400, Math.max(100, Math.round(updates.targetScore))),
      preferredSubjects: updates.preferredSubjects,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function submitOpayPayment(
  user: User,
  payload: { senderName: string; reference: string; note: string; receiptImageData?: string }
): Promise<PaymentSubmission> {
  const paymentId = generateSafeId('pay');
  const paymentRef = doc(db, 'payments', paymentId);
  const userRef = doc(db, 'users', user.uid);

  const cleanSender = payload.senderName.trim().slice(0, 120);
  const cleanRef = payload.reference.trim().slice(0, 100);
  const cleanNote = payload.note.trim().slice(0, 300);
  const validReceipt =
    payload.receiptImageData &&
    payload.receiptImageData.startsWith('data:image/') &&
    payload.receiptImageData.length <= 220000
      ? payload.receiptImageData
      : '';
  const hasReceipt = validReceipt.length > 0;

  const paymentDoc = {
    id: paymentId,
    userId: user.uid,
    userEmail: (user.email || '').slice(0, 200),
    userName: (user.displayName || cleanSender).slice(0, 120),
    senderName: cleanSender,
    reference: cleanRef,
    amount: OPAY_DETAILS.amount,
    paymentMethod: 'OPay' as const,
    note: cleanNote,
    status: 'pending' as const,
    adminNote: '',
    hasReceipt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(paymentRef, paymentDoc);
    if (hasReceipt) {
      const receiptRef = doc(db, 'paymentReceipts', paymentId);
      batch.set(receiptRef, {
        paymentId,
        userId: user.uid,
        imageData: validReceipt,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(userRef, {
      subscriptionStatus: 'pending',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...paymentDoc,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${paymentId}`);
  }
}

export async function fetchPaymentReceipt(paymentId: string): Promise<string | null> {
  const safeId = sanitizeId(paymentId);
  try {
    const snap = await getDoc(doc(db, 'paymentReceipts', safeId));
    if (!snap.exists()) return null;
    const data = snap.data() as { imageData?: string };
    return typeof data.imageData === 'string' && data.imageData.startsWith('data:image/')
      ? data.imageData
      : null;
  } catch (error) {
    if (isTransientNetworkError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, `paymentReceipts/${safeId}`);
  }
}

export async function fetchUserPayments(userId: string): Promise<PaymentSubmission[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', userId),
      limit(20)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as PaymentSubmission;
      return {
        ...data,
        createdAtIso: formatTimestampIso(data.createdAt),
      };
    });
    return rows.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function fetchAllPaymentsForAdmin(): Promise<PaymentSubmission[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as PaymentSubmission;
      return {
        ...data,
        createdAtIso: formatTimestampIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function decidePayment(
  payment: PaymentSubmission,
  decision: 'approved' | 'rejected',
  adminNote: string
): Promise<void> {
  const paymentRef = doc(db, 'payments', payment.id);
  const userRef = doc(db, 'users', payment.userId);
  try {
    const batch = writeBatch(db);
    batch.update(paymentRef, {
      status: decision,
      adminNote: adminNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      subscriptionStatus: decision === 'approved' ? 'active' : 'rejected',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
  }
}

export async function saveExamResult(
  userId: string,
  result: Omit<ExamResultRecord, 'createdAt' | 'createdAtIso'>
): Promise<ExamResultRecord> {
  const resultId = sanitizeId(result.id);
  const ref = doc(db, 'users', userId, 'examResults', resultId);
  const compactReviews = result.reviews.slice(0, 180).map((r) => ({
    questionId: r.questionId.slice(0, 80),
    subject: r.subject.slice(0, 60),
    topic: r.topic.slice(0, 80),
    year: r.year,
    question: r.question.slice(0, 360),
    options: r.options.slice(0, 4).map((o) => o.slice(0, 180)),
    selectedIndex: r.selectedIndex,
    correctIndex: r.correctIndex,
    isCorrect: r.isCorrect,
    explanation: r.explanation.slice(0, 360),
  }));

  const payload = {
    id: resultId,
    userId,
    selectedYear: result.selectedYear.slice(0, 20),
    subjects: result.subjects.slice(0, 4),
    totalQuestions: result.totalQuestions,
    answeredCount: result.answeredCount,
    correctCount: result.correctCount,
    wrongCount: result.wrongCount,
    skippedCount: result.skippedCount,
    jambScore: result.jambScore,
    accuracy: result.accuracy,
    durationSeconds: result.durationSeconds,
    timeUsedSeconds: result.timeUsedSeconds,
    subjectBreakdown: result.subjectBreakdown.slice(0, 4),
    topicBreakdown: result.topicBreakdown.slice(0, 60),
    yearBreakdown: result.yearBreakdown.slice(0, 20),
    reviews: compactReviews,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/examResults/${resultId}`);
  }
}

export async function fetchExamResults(userId: string): Promise<ExamResultRecord[]> {
  try {
    const q = query(
      collection(db, 'users', userId, 'examResults'),
      where('userId', '==', userId),
      limit(30)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data() as ExamResultRecord;
      return {
        ...data,
        createdAtIso: formatTimestampIso(data.createdAt),
      };
    });
    return items.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${userId}/examResults`);
  }
}

export async function deleteExamResult(userId: string, resultId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', userId, 'examResults', resultId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/examResults/${resultId}`);
  }
}

export async function fetchFlashcards(userId: string): Promise<FlashcardItem[]> {
  try {
    const q = query(
      collection(db, 'users', userId, 'flashcards'),
      where('userId', '==', userId),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FlashcardItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${userId}/flashcards`);
  }
}

export async function createFlashcardsBatch(
  userId: string,
  cards: Array<{ subject: string; topic: string; front: string; back: string; sourceYear: string }>
): Promise<FlashcardItem[]> {
  try {
    const batch = writeBatch(db);
    const created: FlashcardItem[] = [];
    for (const card of cards.slice(0, 20)) {
      const id = generateSafeId('fc');
      const ref = doc(db, 'users', userId, 'flashcards', id);
      const docData = {
        id,
        userId,
        subject: card.subject.trim().slice(0, 80) || 'General',
        topic: card.topic.trim().slice(0, 100) || 'Key Concept',
        front: card.front.trim().slice(0, 500),
        back: card.back.trim().slice(0, 1000),
        sourceYear: card.sourceYear.trim().slice(0, 20) || 'Custom',
        mastered: false,
        reviewCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(ref, docData);
      created.push({
        ...docData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/flashcards`);
  }
}

export async function updateFlashcardMastery(
  userId: string,
  cardId: string,
  mastered: boolean,
  reviewCount: number
): Promise<void> {
  const ref = doc(db, 'users', userId, 'flashcards', cardId);
  try {
    await updateDoc(ref, {
      mastered,
      reviewCount: Math.min(100000, Math.max(0, Math.round(reviewCount))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/flashcards/${cardId}`);
  }
}

export async function removeFlashcard(userId: string, cardId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', userId, 'flashcards', cardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/flashcards/${cardId}`);
  }
}
