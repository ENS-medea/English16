import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  buildFirestoreErrorInfo,
  db,
  formatFirebaseErrorAr,
  handleFirestoreError,
  OperationType,
  storage,
} from '../firebase';
import {
  VALID_SLOTS,
  type PageView,
  type SlotId,
  type SlotImage,
  type SyncNavigationState,
} from '../types/app';

const SYNC_DOC_PATH = 'app_state/sync';

export function createEmptySlotImages(): Record<SlotId, SlotImage[]> {
  return {
    'manar-shmini': [],
    ahlam: [],
    alaa: [],
    fares: [],
    'manar-qara': [],
  };
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  return Date.now();
}

export async function checkUserIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  if (!emailVerified) {
    return false;
  }
  const adminPath = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    console.error('Admin check error:', JSON.stringify(buildFirestoreErrorInfo(error, OperationType.GET, adminPath)));
    return false;
  }
}

export function subscribeSlotImages(
  onData: (imagesBySlot: Record<SlotId, SlotImage[]>) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const path = 'slot_images';
  const q = query(collection(db, path), where('slotId', 'in', VALID_SLOTS));

  return onSnapshot(
    q,
    (snapshot) => {
      const grouped = createEmptySlotImages();
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as {
          id?: string;
          slotId?: SlotId;
          url?: string;
          storagePath?: string;
          caption?: string;
          createdAt?: unknown;
        };
        if (
          !data.slotId ||
          !VALID_SLOTS.includes(data.slotId) ||
          typeof data.url !== 'string' ||
          !data.url.startsWith('https://')
        ) {
          return;
        }
        grouped[data.slotId].push({
          id: typeof data.id === 'string' ? data.id : docSnap.id,
          url: data.url,
          storagePath: typeof data.storagePath === 'string' ? data.storagePath : '',
          caption: typeof data.caption === 'string' ? data.caption : '',
          createdAt: toMillis(data.createdAt),
        });
      });

      for (const slot of VALID_SLOTS) {
        grouped[slot].sort((a, b) => a.createdAt - b.createdAt);
      }

      onData(grouped);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(buildFirestoreErrorInfo(error, OperationType.LIST, path)));
      onError(formatFirebaseErrorAr(error, 'تعذر تحميل الصور من قاعدة البيانات.'));
    }
  );
}

export function subscribeSyncNavigation(
  onData: (syncState: SyncNavigationState) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'app_state', 'sync'),
    (docSnap) => {
      if (!docSnap.exists()) {
        return;
      }
      const data = docSnap.data() as {
        currentPage?: PageView;
        ahlamStepId?: string | null;
        alaaNodeId?: string | null;
        manarQaraStepId?: string | null;
        sourceSessionId?: string;
        updatedAt?: unknown;
      };

      const validPages: PageView[] = ['home', ...VALID_SLOTS];
      const currentPage =
        data.currentPage && validPages.includes(data.currentPage) ? data.currentPage : 'home';

      onData({
        currentPage,
        ahlamStepId: typeof data.ahlamStepId === 'string' ? data.ahlamStepId : null,
        alaaNodeId: typeof data.alaaNodeId === 'string' ? data.alaaNodeId : null,
        manarQaraStepId: typeof data.manarQaraStepId === 'string' ? data.manarQaraStepId : null,
        sourceSessionId: typeof data.sourceSessionId === 'string' ? data.sourceSessionId : 'server',
        updatedAt: toMillis(data.updatedAt),
      });
    },
    (error) => {
      console.error(
        'Firestore Error:',
        JSON.stringify(buildFirestoreErrorInfo(error, OperationType.GET, SYNC_DOC_PATH))
      );
      onError(formatFirebaseErrorAr(error, 'تعذر مزامنة التنقل من قاعدة البيانات.'));
    }
  );
}

export async function publishSyncNavigation(next: {
  currentPage: PageView;
  ahlamStepId: string | null;
  alaaNodeId: string | null;
  manarQaraStepId: string | null;
  sourceSessionId: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('يجب تسجيل الدخول كمسؤول لمزامنة التنقل.');
  }

  try {
    await setDoc(doc(db, 'app_state', 'sync'), {
      currentPage: next.currentPage,
      ahlamStepId: next.ahlamStepId,
      alaaNodeId: next.alaaNodeId,
      manarQaraStepId: next.manarQaraStepId,
      sourceSessionId: next.sourceSessionId,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SYNC_DOC_PATH);
  }
}

export async function uploadSlotImageToFirebase(params: {
  slotId: SlotId;
  blob: Blob;
  ext: 'png' | 'jpg' | 'webp' | 'gif';
  caption: string;
}): Promise<SlotImage> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('يجب تسجيل الدخول كمسؤول لرفع الصور.');
  }

  const imageId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `img_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const storagePath = `slots/${params.slotId}/${imageId}.${params.ext}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, params.blob, {
    contentType: params.blob.type || `image/${params.ext === 'jpg' ? 'jpeg' : params.ext}`,
  });

  const downloadUrl = await getDownloadURL(storageRef);
  const docPath = `slot_images/${imageId}`;

  try {
    await setDoc(doc(db, 'slot_images', imageId), {
      id: imageId,
      slotId: params.slotId,
      url: downloadUrl,
      storagePath,
      caption: params.caption.trim().slice(0, 120),
      authorUid: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Roll back orphan uploaded storage object if Firestore write failed
    await deleteObject(storageRef).catch(() => {});
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return {
    id: imageId,
    url: downloadUrl,
    storagePath,
    caption: params.caption.trim().slice(0, 120),
    createdAt: Date.now(),
  };
}

export async function deleteSlotImageFromFirebase(image: SlotImage): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('يجب تسجيل الدخول كمسؤول لحذف الصور.');
  }

  const docPath = `slot_images/${image.id}`;
  try {
    await deleteDoc(doc(db, 'slot_images', image.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }

  if (image.storagePath) {
    try {
      await deleteObject(ref(storage, image.storagePath));
    } catch (storageErr) {
      const code =
        typeof storageErr === 'object' && storageErr !== null && 'code' in storageErr
          ? String((storageErr as { code?: unknown }).code ?? '')
          : '';
      if (code !== 'storage/object-not-found') {
        console.warn('Could not delete file from Firebase Storage:', storageErr);
      }
    }
  }
}
