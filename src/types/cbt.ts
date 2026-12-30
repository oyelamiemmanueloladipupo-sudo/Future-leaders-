export const ADMIN_EMAILS = [
  'jacknicolas293@gmail.com',
  'piro20ten@gmail.com',
] as const;

export const ADMIN_EMAIL = ADMIN_EMAILS[0];

export const FREE_TRIAL_EXAM_LIMIT = 3;

export const OPAY_DETAILS = {
  provider: 'OPay',
  accountNumber: '8128588627',
  accountName: 'Oyelami Emmanuel oladipupo',
  amount: 3000,
  currency: '₦',
  packageName: 'Full CBT Access Package',
} as const;

export const MANDATORY_SUBJECT = 'Use of English';

export const OPTIONAL_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'Government',
  'Literature in English',
  'Commerce',
  'Accounting',
  'CRK',
  'Geography',
] as const;

export type OptionalSubject = (typeof OPTIONAL_SUBJECTS)[number];
export type SubjectName = typeof MANDATORY_SUBJECT | OptionalSubject;

export const EXAM_YEARS: number[] = Array.from({ length: 17 }, (_, i) => 2010 + i);
export type YearSelection = 'ALL' | `${number}`;

export const EXAM_DURATION_SECONDS = 2 * 60 * 60; // 2 hours (120 minutes)
export const ENGLISH_QUESTION_COUNT = 60;
export const OPTIONAL_QUESTION_COUNT = 40;

export interface Question {
  id: string;
  subject: string;
  topic: string;
  year: number;
  question: string;
  options: [string, string, string, string] | string[];
  answerIndex: number;
  explanation: string;
  isAIGenerated?: boolean;
}

export interface ActiveExamSession {
  id: string;
  selectedYear: YearSelection;
  subjects: [string, string, string, string];
  questions: Question[];
  answers: Record<string, number>;
  flagged: Record<string, boolean>;
  startedAtMs: number;
  durationSeconds: number;
  remainingSeconds: number;
}

export interface SubjectBreakdownItem {
  subject: string;
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number; // Scaled out of 100
  accuracy: number; // 0-100
}

export interface TopicBreakdownItem {
  subject: string;
  topic: string;
  total: number;
  correct: number;
  accuracy: number;
}

export interface YearBreakdownItem {
  era: string;
  total: number;
  correct: number;
  accuracy: number;
}

export interface ReviewItem {
  questionId: string;
  subject: string;
  topic: string;
  year: number;
  question: string;
  options: string[];
  selectedIndex: number; // -1 for skipped
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface ExamResultRecord {
  id: string;
  userId: string;
  selectedYear: string;
  subjects: string[];
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  jambScore: number; // Out of 400
  accuracy: number; // 0-100
  durationSeconds: number;
  timeUsedSeconds: number;
  subjectBreakdown: SubjectBreakdownItem[];
  topicBreakdown: TopicBreakdownItem[];
  yearBreakdown: YearBreakdownItem[];
  reviews: ReviewItem[];
  createdAt?: unknown;
  createdAtIso?: string;
}

export type SubscriptionStatus = 'unpaid' | 'pending' | 'active' | 'rejected';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  targetScore: number;
  preferredSubjects: [string, string, string];
  subscriptionStatus: SubscriptionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentSubmission {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  senderName: string;
  reference: string;
  amount: number;
  paymentMethod: 'OPay';
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  hasReceipt?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtIso?: string;
}

export interface FlashcardItem {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  front: string;
  back: string;
  sourceYear: string;
  mastered: boolean;
  reviewCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppView = 'dashboard' | 'literature' | 'exam' | 'results' | 'analytics' | 'flashcards' | 'profile' | 'admin';
