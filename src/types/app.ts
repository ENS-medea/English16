export type SlotId = 'manar-shmini' | 'ahlam' | 'alaa' | 'fares' | 'manar-qara';
export type PageView = 'home' | SlotId;

export interface SlotImage {
  id: string;
  url: string;
  storagePath?: string;
  caption: string;
  createdAt: number;
}

export interface SyncNavigationState {
  currentPage: PageView;
  ahlamStepId: string | null;
  alaaNodeId: string | null;
  manarQaraStepId: string | null;
  updatedAt: number;
  sourceSessionId: string;
}

export interface MemberSlotConfig {
  id: SlotId;
  name: string;
}

export const MEMBER_SLOTS: MemberSlotConfig[] = [
  { id: 'manar-shmini', name: 'منار شميني' },
  { id: 'ahlam', name: 'أحلام بونوة' },
  { id: 'alaa', name: 'آلاء خالدي' },
  { id: 'fares', name: 'فارس كعوان' },
  { id: 'manar-qara', name: 'منار قارة برنو' },
];

export const VALID_SLOTS: SlotId[] = ['manar-shmini', 'ahlam', 'alaa', 'fares', 'manar-qara'];
