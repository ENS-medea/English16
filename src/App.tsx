/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlaaPage, type AlaaNode } from './components/AlaaPage';
import { FlowchartMemberPage, type FlowchartStep } from './components/FlowchartMemberPage';
import { LoginAndAdminModal } from './components/LoginAndAdminModal';
import { ManarQaraPage } from './components/ManarQaraPage';
import { SimpleMemberPage } from './components/SimpleMemberPage';
import {
  MEMBER_SLOTS,
  type PageView,
  type SlotId,
  type SlotImage,
  type SyncNavigationState,
} from './types/app';

const AHLAM_STEPS: FlowchartStep[] = [
  {
    id: 'first',
    label: 'First',
    detailText: 'First, it helps us understand the lesson well, for example, lab work.',
  },
  {
    id: 'second',
    label: 'Second',
    detailText: 'Second, it makes learning easy and fun, for example, class games.',
  },
  {
    id: 'third',
    label: 'Third',
    detailText: 'Third, it helps students work together, for example, group work.',
  },
];

const EMPTY_SLOT_IMAGES: Record<SlotId, SlotImage[]> = {
  'manar-shmini': [],
  ahlam: [],
  alaa: [],
  fares: [],
  'manar-qara': [],
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageView>('home');
  const [ahlamStepId, setAhlamStepId] = useState<string | null>(null);
  const [alaaNodeId, setAlaaNodeId] = useState<AlaaNode['id'] | null>(null);
  const [manarQaraStepId, setManarQaraStepId] = useState<string | null>(null);

  const [slotImages, setSlotImages] = useState<Record<SlotId, SlotImage[]>>(EMPTY_SLOT_IMAGES);
  const [isLoadingState, setIsLoadingState] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);

  // Admin auth token kept strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const sessionIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `sess_${Math.random().toString(36).slice(2)}`
  );
  const lastSyncTimestampRef = useRef<number>(0);

  const applySyncNavigation = useCallback((syncState: SyncNavigationState, force = false) => {
    if (syncState.sourceSessionId === sessionIdRef.current) {
      lastSyncTimestampRef.current = Math.max(lastSyncTimestampRef.current, syncState.updatedAt);
      return;
    }
    if (!force && syncState.updatedAt <= lastSyncTimestampRef.current) {
      return;
    }
    lastSyncTimestampRef.current = syncState.updatedAt;
    setCurrentPage(syncState.currentPage);
    setAhlamStepId(syncState.ahlamStepId);
    setAlaaNodeId((syncState.alaaNodeId as AlaaNode['id'] | null) ?? null);
    setManarQaraStepId(syncState.manarQaraStepId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const fetchInitialState = useCallback(async () => {
    setIsLoadingState(true);
    setServerError(null);
    try {
      const resp = await fetch('/api/state');
      const text = await resp.text();
      let data: {
        slotImages?: Record<SlotId, SlotImage[]>;
        syncState?: SyncNavigationState;
        error?: string;
      } = {};
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`استجابة غير صالحة من الخادم (${resp.status}).`);
      }

      if (!resp.ok) {
        throw new Error(data.error || `تعذر تحميل البيانات من الخادم (${resp.status}).`);
      }

      if (data.slotImages) {
        setSlotImages(data.slotImages);
      }
      if (data.syncState) {
        lastSyncTimestampRef.current = data.syncState.updatedAt;
        setCurrentPage(data.syncState.currentPage);
        setAhlamStepId(data.syncState.ahlamStepId);
        setAlaaNodeId((data.syncState.alaaNodeId as AlaaNode['id'] | null) ?? null);
        setManarQaraStepId(data.syncState.manarQaraStepId);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'تعذر الاتصال بالخادم لتحميل البيانات.';
      setServerError(msg);
    } finally {
      setIsLoadingState(false);
    }
  }, []);

  useEffect(() => {
    void fetchInitialState();

    const evtSource = new EventSource('/api/sync/stream');

    evtSource.addEventListener('init', (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as {
          slotImages?: Record<SlotId, SlotImage[]>;
          syncState?: SyncNavigationState;
        };
        setServerError(null);
        if (parsed.slotImages) {
          setSlotImages(parsed.slotImages);
        }
        if (parsed.syncState) {
          applySyncNavigation(parsed.syncState, false);
        }
      } catch {
        // Ignore malformed SSE payloads
      }
    });

    evtSource.addEventListener('navigation', (event) => {
      try {
        const syncState = JSON.parse((event as MessageEvent).data) as SyncNavigationState;
        applySyncNavigation(syncState, true);
      } catch {
        // Ignore malformed SSE payloads
      }
    });

    evtSource.addEventListener('images_update', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          slotImages?: Record<SlotId, SlotImage[]>;
        };
        if (payload.slotImages) {
          setSlotImages(payload.slotImages);
        }
      } catch {
        // Ignore malformed SSE payloads
      }
    });

    evtSource.onerror = () => {
      // Browser EventSource automatically retries; surface subtle notice only if initial load also failed
    };

    return () => {
      evtSource.close();
    };
  }, [applySyncNavigation, fetchInitialState]);

  const handleSessionExpired = useCallback((reason?: string) => {
    setAdminToken(null);
    setServerError(reason || 'انتهت صلاحية جلسة الإدارة. يرجى تسجيل الدخول مجدداً.');
  }, []);

  const broadcastNavigationIfAdmin = useCallback(
    async (next: {
      currentPage: PageView;
      ahlamStepId: string | null;
      alaaNodeId: AlaaNode['id'] | null;
      manarQaraStepId: string | null;
    }) => {
      if (!adminToken) return;
      try {
        const resp = await fetch('/api/sync/navigate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            ...next,
            sourceSessionId: sessionIdRef.current,
          }),
        });

        if (resp.status === 401) {
          handleSessionExpired('انتهت صلاحية جلسة الإدارة. يرجى تسجيل الدخول مجدداً لمزامنة الأجهزة.');
          return;
        }

        if (!resp.ok) {
          const body = (await resp.json().catch(() => ({}))) as { error?: string };
          setServerError(body.error || 'تعذر مزامنة الحركة مع الخادم.');
          return;
        }

        const data = (await resp.json()) as { syncState?: SyncNavigationState };
        if (data.syncState) {
          lastSyncTimestampRef.current = Math.max(
            lastSyncTimestampRef.current,
            data.syncState.updatedAt
          );
        }
        setServerError(null);
      } catch {
        setServerError('تعذر الاتصال بالخادم لمزامنة التنقل مع الأجهزة الأخرى.');
      }
    },
    [adminToken, handleSessionExpired]
  );

  const navigateToPage = (page: PageView) => {
    const next = {
      currentPage: page,
      ahlamStepId: page === 'ahlam' ? null : ahlamStepId,
      alaaNodeId: page === 'alaa' ? null : alaaNodeId,
      manarQaraStepId: page === 'manar-qara' ? null : manarQaraStepId,
    };
    if (page === 'home') {
      next.ahlamStepId = null;
      next.alaaNodeId = null;
      next.manarQaraStepId = null;
    }

    setCurrentPage(next.currentPage);
    setAhlamStepId(next.ahlamStepId);
    setAlaaNodeId(next.alaaNodeId);
    setManarQaraStepId(next.manarQaraStepId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void broadcastNavigationIfAdmin(next);
  };

  const handleSelectAhlamStep = (stepId: string | null) => {
    setAhlamStepId(stepId);
    void broadcastNavigationIfAdmin({
      currentPage: 'ahlam',
      ahlamStepId: stepId,
      alaaNodeId,
      manarQaraStepId,
    });
  };

  const handleSelectAlaaNode = (nodeId: AlaaNode['id'] | null) => {
    setAlaaNodeId(nodeId);
    void broadcastNavigationIfAdmin({
      currentPage: 'alaa',
      ahlamStepId,
      alaaNodeId: nodeId,
      manarQaraStepId,
    });
  };

  const handleSelectManarQaraStep = (stepId: string | null) => {
    setManarQaraStepId(stepId);
    void broadcastNavigationIfAdmin({
      currentPage: 'manar-qara',
      ahlamStepId,
      alaaNodeId,
      manarQaraStepId: stepId,
    });
  };

  const handleDeleteImage = async (slotId: SlotId, imageId: string) => {
    if (!adminToken) return;
    try {
      const resp = await fetch(`/api/slots/${slotId}/images/${encodeURIComponent(imageId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      if (resp.status === 401) {
        handleSessionExpired('انتهت صلاحية جلسة الإدارة. يرجى تسجيل الدخول مجدداً.');
        return;
      }

      const data = (await resp.json().catch(() => ({}))) as {
        images?: SlotImage[];
        error?: string;
      };

      if (!resp.ok || !data.images) {
        setServerError(data.error || 'تعذر حذف الصورة من الخادم.');
        return;
      }

      setSlotImages((prev) => ({ ...prev, [slotId]: data.images! }));
      setServerError(null);
    } catch {
      setServerError('تعذر الاتصال بالخادم أثناء حذف الصورة.');
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setIsAdminModalOpen(false);
  };

  return (
    <main className="min-h-screen w-full bg-white text-black px-4 py-8 sm:py-12">
      {/* Minimal Monochrome Login / Admin Trigger */}
      <div className="w-full max-w-4xl mx-auto flex items-center justify-end mb-6 sm:mb-8">
        <button
          type="button"
          onClick={() => setIsAdminModalOpen(true)}
          className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium border border-black rounded-lg transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 ${
            adminToken
              ? 'bg-black text-white hover:bg-neutral-800'
              : 'bg-white text-black hover:bg-black hover:text-white'
          }`}
        >
          {adminToken ? 'إدارة الصور' : 'تسجيل الدخول'}
        </button>
      </div>

      {/* Explicit Server / Network Error Notice */}
      {serverError && (
        <div
          role="alert"
          className="w-full max-w-2xl mx-auto mb-6 p-4 border border-black bg-neutral-50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-xs sm:text-sm text-black leading-relaxed">{serverError}</p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchInitialState()}
              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-black hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={() => setServerError(null)}
              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-black bg-white border border-black hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
            >
              إخفاء
            </button>
          </div>
        </div>
      )}

      {isLoadingState && (
        <div className="w-full max-w-md mx-auto mb-4 text-center text-xs text-neutral-500">
          جاري تحميل البيانات...
        </div>
      )}

      <AnimatePresence mode="wait">
        {currentPage === 'home' && (
          <motion.div
            key="home-page"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col items-center"
          >
            <h1
              dir="ltr"
              className="font-latin text-center text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-black text-balance max-w-2xl"
            >
              Learning by doing (Experiential learning)
            </h1>

            <div className="mt-10 sm:mt-12 w-full max-w-xs sm:max-w-sm flex flex-col items-center gap-4">
              {MEMBER_SLOTS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => navigateToPage(slot.id)}
                  className="w-full min-h-[52px] px-6 py-3.5 text-base sm:text-lg font-medium text-center bg-white text-black border border-black rounded-lg hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                >
                  {slot.name}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {currentPage === 'manar-shmini' && (
          <motion.div
            key="manar-shmini-page"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <SimpleMemberPage
              memberName="منار شميني"
              images={slotImages['manar-shmini']}
              isAdmin={Boolean(adminToken)}
              onDeleteImage={(imageId) => void handleDeleteImage('manar-shmini', imageId)}
              onBack={() => navigateToPage('home')}
            />
          </motion.div>
        )}

        {currentPage === 'ahlam' && (
          <motion.div
            key="ahlam-page"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <FlowchartMemberPage
              heading="Importance of Learning by Doing"
              headingDir="ltr"
              subtitle="Learning by doing is very good for students."
              steps={AHLAM_STEPS}
              selectedStepId={ahlamStepId}
              onSelectStep={handleSelectAhlamStep}
              images={slotImages.ahlam}
              isAdmin={Boolean(adminToken)}
              onDeleteImage={(imageId) => void handleDeleteImage('ahlam', imageId)}
              onBack={() => navigateToPage('home')}
            />
          </motion.div>
        )}

        {currentPage === 'alaa' && (
          <motion.div
            key="alaa-page"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <AlaaPage
              activeNodeId={alaaNodeId}
              onSelectNode={handleSelectAlaaNode}
              images={slotImages.alaa}
              isAdmin={Boolean(adminToken)}
              onDeleteImage={(imageId) => void handleDeleteImage('alaa', imageId)}
              onBack={() => navigateToPage('home')}
            />
          </motion.div>
        )}

        {currentPage === 'fares' && (
          <motion.div
            key="fares-page"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <SimpleMemberPage
              memberName="فارس كعوان"
              images={slotImages.fares}
              isAdmin={Boolean(adminToken)}
              onDeleteImage={(imageId) => void handleDeleteImage('fares', imageId)}
              onBack={() => navigateToPage('home')}
            />
          </motion.div>
        )}

        {currentPage === 'manar-qara' && (
          <motion.div
            key="manar-qara-page"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            <ManarQaraPage
              selectedId={manarQaraStepId}
              onSelectItem={handleSelectManarQaraStep}
              images={slotImages['manar-qara']}
              isAdmin={Boolean(adminToken)}
              onDeleteImage={(imageId) => void handleDeleteImage('manar-qara', imageId)}
              onBack={() => navigateToPage('home')}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <LoginAndAdminModal
        isOpen={isAdminModalOpen}
        adminToken={adminToken}
        slotImages={slotImages}
        onClose={() => setIsAdminModalOpen(false)}
        onAuthenticated={(token) => {
          setAdminToken(token);
          setServerError(null);
        }}
        onSessionExpired={(reason) => handleSessionExpired(reason)}
        onLogout={handleLogout}
        onImageAdded={(slotId, images) =>
          setSlotImages((prev) => ({ ...prev, [slotId]: images }))
        }
        onDeleteImage={handleDeleteImage}
        onNavigateToSlot={(slotId) => navigateToPage(slotId)}
      />
    </main>
  );
}
