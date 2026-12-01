import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'clastyzoom2@gmail.com';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const storage = getStorage(app);

let analyticsInstance: Analytics | null = null;
let analyticsInitialized = false;

export async function initAnalyticsSafely(): Promise<Analytics | null> {
  if (analyticsInitialized) {
    return analyticsInstance;
  }
  analyticsInitialized = true;

  if (typeof window === 'undefined' || !firebaseConfig.measurementId) {
    return null;
  }

  try {
    const supported = await isSupported();
    if (!supported) {
      return null;
    }
    analyticsInstance = getAnalytics(app);
    return analyticsInstance;
  } catch {
    // Gracefully ignore blocked trackers or unsupported browser environments
    return null;
  }
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; errorMessage?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    if (rawMsg.includes('the client is offline') || rawMsg.includes('unavailable')) {
      console.error('Firestore connection check failed (offline):', rawMsg);
      return {
        ok: false,
        errorMessage: 'تعذر الاتصال بقاعدة بيانات Firebase. يرجى التحقق من اتصال الإنترنت وإعدادات المشروع.',
      };
    }
    return { ok: true };
  }
}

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

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirebaseErrorAr(error: unknown, fallback: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');

  if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
    return 'لا تملك صلاحية تنفيذ هذا الإجراء في قاعدة البيانات (permission-denied). تأكد من تسجيل الدخول بحساب الإدارة المعتمد.';
  }
  if (code === 'unavailable' || msg.includes('the client is offline') || code === 'network-request-failed') {
    return 'تعذر الاتصال بخدمات Firebase. تحقق من اتصال الإنترنت ثم أعد المحاولة.';
  }
  if (code === 'resource-exhausted' || msg.includes('Quota exceeded')) {
    return 'تم تجاوز الحد اليومي المسموح به في قاعدة البيانات (Quota exceeded).';
  }
  if (code === 'storage/unauthorized') {
    return 'تم رفض رفع أو حذف الصورة من Firebase Storage (storage/unauthorized). تأكد من تفعيل Storage وقواعد الحماية في مشروع casty-zoom1.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'لم يتم العثور على مساحة التخزين Firebase Storage في مشروع casty-zoom1. يرجى تفعيل Storage من لوحة تحكم Firebase.';
  }
  if (code === 'storage/quota-exceeded') {
    return 'تم بلوغ الحد الأقصى لمساحة التخزين في Firebase Storage.';
  }
  if (code === 'storage/canceled') {
    return 'تم إلغاء عملية رفع الصورة.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return 'انتهت مهلة الاتصال أثناء رفع الصورة إلى Firebase Storage. أعد المحاولة مجدداً.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
  }
  if (code === 'auth/popup-blocked') {
    return 'قام المتصفح بحظر نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'النطاق الحالي غير مضاف في قائمة النطاقات المصرح بها في Firebase Authentication (auth/unauthorized-domain).';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'تسجيل الدخول عبر Google غير مفعّل في إعدادات Authentication لمشروع casty-zoom1.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بخدمة المصادقة. تحقق من الشبكة وأعد المحاولة.';
  }

  return msg ? `${fallback} (${code || msg})` : fallback;
}

export { app };
