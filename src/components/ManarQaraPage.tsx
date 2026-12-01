import { AnimatePresence, motion } from 'motion/react';
import type { SlotImage } from '../types/app';
import { SlotImagesGallery } from './SlotImagesGallery';

interface ManarQaraPageProps {
  selectedId: string | null;
  onSelectItem: (itemId: string | null) => void;
  images?: SlotImage[];
  isAdmin?: boolean;
  onDeleteImage?: (imageId: string) => void;
  onBack: () => void;
}

interface CharacteristicItem {
  id: string;
  indexLabel: string;
  title: string;
  description: string;
}

const CHARACTERISTICS: CharacteristicItem[] = [
  {
    id: 'active-participation',
    indexLabel: '01',
    title: '1. Active Participation',
    description:
      'Students actively participate in the learning process instead of only listening to the teacher.',
  },
  {
    id: 'learning-through-experience',
    indexLabel: '02',
    title: '2. Learning Through Experience',
    description: 'Students learn by doing activities and having real experiences.',
  },
  {
    id: 'practical-application',
    indexLabel: '03',
    title: '3. Practical Application',
    description: 'Students use what they learn in real-life situations.',
  },
  {
    id: 'learning-from-mistakes',
    indexLabel: '04',
    title: '4. Learning from Mistakes',
    description: 'Students learn from their mistakes and try to improve their performance.',
  },
  {
    id: 'critical-thinking',
    indexLabel: '05',
    title: '5. Critical Thinking',
    description:
      'Students develop their thinking and problem-solving skills through practical activities.',
  },
  {
    id: 'reflection',
    indexLabel: '06',
    title: '6. Reflection',
    description: 'Students think about their experiences and understand what they have learned.',
  },
  {
    id: 'collaboration',
    indexLabel: '07',
    title: '7. Collaboration',
    description: 'Students work together, share ideas, and learn from each other.',
  },
  {
    id: 'student-centered-learning',
    indexLabel: '08',
    title: '8. Student-Centered Learning',
    description: 'Students take an active role and responsibility in their own learning.',
  },
];

export function ManarQaraPage({
  selectedId,
  onSelectItem,
  images = [],
  isAdmin = false,
  onDeleteImage,
  onBack,
}: ManarQaraPageProps) {
  const selectedItem = CHARACTERISTICS.find((item) => item.id === selectedId) ?? null;

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col">
      <AnimatePresence mode="wait">
        {selectedItem === null ? (
          <motion.div
            key="manar-qara-list"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-4 mb-10 sm:mb-12">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-sm font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M6 3.5L10.5 8L6 12.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="square"
                  />
                </svg>
                <span>رجوع</span>
              </button>

              <span className="font-latin text-xs font-medium text-neutral-500 tabular-nums">
                8 Items
              </span>
            </div>

            {/* Centered Modern Header */}
            <motion.header
              dir="ltr"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="text-center mb-10 sm:mb-12"
            >
              <h1 className="font-latin text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-black text-balance">
                Characteristics of Learning by Doing
              </h1>
            </motion.header>

            {/* Clean Modern Monochrome Floating Cards List */}
            <section aria-label="Characteristics list" dir="ltr" className="w-full">
              <div className="flex flex-col gap-3.5 sm:gap-4">
                {CHARACTERISTICS.map((item, idx) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectItem(item.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: 0.04 + idx * 0.045,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.99 }}
                    className="group w-full min-h-[72px] px-5 py-4 sm:px-6 sm:py-5 bg-white text-black border border-neutral-300 hover:border-black rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_28px_rgba(0,0,0,0.08)] flex items-center justify-between gap-4 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="font-latin w-9 h-9 rounded-full border border-neutral-300 group-hover:bg-black group-hover:border-black group-hover:text-white flex items-center justify-center text-xs font-semibold tabular-nums text-neutral-600 transition-colors duration-200 shrink-0">
                        {item.indexLabel}
                      </span>
                      <span className="font-latin text-base sm:text-lg font-semibold tracking-tight leading-snug text-black">
                        {item.title}
                      </span>
                    </div>

                    <span className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 group-hover:text-black group-hover:translate-x-0.5 transition-all duration-200 shrink-0">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M6 3.5L10.5 8L6 12.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </motion.button>
                ))}
              </div>
            </section>

            <SlotImagesGallery
              images={images}
              isAdmin={isAdmin}
              onDeleteImage={onDeleteImage}
            />
          </motion.div>
        ) : (
          /* Quiet Monochrome Reading Card Detail View */
          <motion.div
            key={`manar-qara-detail-${selectedItem.id}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col min-h-[68vh]"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-4 mb-10 sm:mb-12">
              <button
                type="button"
                onClick={() => onSelectItem(null)}
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-sm font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M6 3.5L10.5 8L6 12.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="square"
                  />
                </svg>
                <span>رجوع</span>
              </button>

              <span className="font-latin text-xs font-medium text-neutral-500 tabular-nums">
                {selectedItem.indexLabel} / 08
              </span>
            </div>

            {/* Centered Modern Soft-Edge Monochrome Detail Card */}
            <div dir="ltr" className="flex-1 flex items-center justify-center py-4 sm:py-8">
              <div className="w-full max-w-2xl bg-white border border-neutral-300 rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.06)] px-6 py-10 sm:px-12 sm:py-14 text-center">
                <span className="font-latin inline-flex items-center justify-center w-10 h-10 rounded-full bg-black text-white text-xs font-semibold tabular-nums mb-5">
                  {selectedItem.indexLabel}
                </span>

                <h2 className="font-latin text-xl sm:text-2xl font-bold tracking-tight text-black text-balance">
                  {selectedItem.title}
                </h2>

                <div className="w-12 h-px bg-neutral-300 mx-auto my-6" />

                <p className="font-latin text-lg sm:text-xl md:text-2xl font-normal tracking-tight text-neutral-800 leading-relaxed text-balance">
                  {selectedItem.description}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
