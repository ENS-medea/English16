import { AnimatePresence, motion } from 'motion/react';
import type { SlotImage } from '../types/app';
import { SlotImagesGallery } from './SlotImagesGallery';

export interface FlowchartStep {
  id: string;
  label: string;
  detailText: string;
}

interface FlowchartMemberPageProps {
  heading: string;
  headingDir?: 'ltr' | 'rtl';
  subtitle?: string;
  steps: FlowchartStep[];
  selectedStepId: string | null;
  onSelectStep: (stepId: string | null) => void;
  images?: SlotImage[];
  isAdmin?: boolean;
  onDeleteImage?: (imageId: string) => void;
  onBack: () => void;
}

export function FlowchartMemberPage({
  heading,
  headingDir = 'ltr',
  subtitle,
  steps,
  selectedStepId,
  onSelectStep,
  images = [],
  isAdmin = false,
  onDeleteImage,
  onBack,
}: FlowchartMemberPageProps) {
  const selectedStep = steps.find((step) => step.id === selectedStepId) ?? null;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col">
      <AnimatePresence mode="wait">
        {selectedStep === null ? (
          <motion.div
            key="flowchart-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col"
          >
            {/* Top Back Button to Main List */}
            <div className="flex items-center justify-start mb-10 sm:mb-12">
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
            </div>

            {/* Page Title & Optional Subtitle */}
            <motion.header
              dir={headingDir}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="text-center mb-12 sm:mb-16"
            >
              <h1
                className={`${
                  headingDir === 'ltr' ? 'font-latin' : ''
                } text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-black text-balance`}
              >
                {heading}
              </h1>
              {subtitle && (
                <p className="font-latin mt-3 text-base sm:text-lg text-neutral-700 leading-relaxed">
                  {subtitle}
                </p>
              )}
            </motion.header>

            {/* Architectural Flowchart Diagram */}
            <section aria-label="Flowchart diagram" dir="ltr" className="w-full">
              {/* Desktop Horizontal Flowchart */}
              <div className="hidden md:flex items-center justify-center w-full">
                {steps.map((step, idx) => (
                  <div key={step.id} className="flex items-center">
                    <motion.button
                      type="button"
                      onClick={() => {
                        onSelectStep(step.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.35,
                        delay: 0.08 + idx * 0.16,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      className="font-latin w-48 lg:w-56 min-h-[92px] px-4 py-4 bg-white text-black border border-black rounded-lg text-sm lg:text-base font-semibold tracking-tight leading-snug text-balance hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                    >
                      {step.label}
                    </motion.button>

                    {idx < steps.length - 1 && (
                      <div className="w-10 lg:w-14 h-6 flex items-center justify-center shrink-0">
                        <svg
                          viewBox="0 0 64 24"
                          className="w-full h-full overflow-visible"
                          aria-hidden="true"
                        >
                          <motion.circle
                            cx="4"
                            cy="12"
                            r="2.2"
                            fill="#ffffff"
                            stroke="#000000"
                            strokeWidth="1.25"
                            initial={{ opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.2, delay: 0.16 + idx * 0.16 }}
                          />
                          <motion.line
                            x1="6"
                            y1="12"
                            x2="56"
                            y2="12"
                            stroke="#000000"
                            strokeWidth="1.25"
                            initial={{ pathLength: 0, opacity: 0 }}
                            animate={{ pathLength: 1, opacity: 1 }}
                            transition={{
                              duration: 0.28,
                              delay: 0.18 + idx * 0.16,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                          />
                          <motion.path
                            d="M52 8.5L57.5 12L52 15.5"
                            fill="none"
                            stroke="#000000"
                            strokeWidth="1.25"
                            strokeLinecap="square"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.18, delay: 0.32 + idx * 0.16 }}
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Mobile Vertical Flowchart */}
              <div className="flex md:hidden flex-col items-center w-full max-w-xs mx-auto">
                {steps.map((step, idx) => (
                  <div key={`${step.id}-mobile`} className="flex flex-col items-center w-full">
                    <motion.button
                      type="button"
                      onClick={() => {
                        onSelectStep(step.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.35,
                        delay: 0.08 + idx * 0.16,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      whileTap={{ scale: 0.985 }}
                      className="font-latin w-full min-h-[68px] px-5 py-4 bg-white text-black border border-black rounded-lg text-base font-semibold tracking-tight leading-snug text-balance hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                    >
                      {step.label}
                    </motion.button>

                    {idx < steps.length - 1 && (
                      <div className="w-6 h-11 flex items-center justify-center shrink-0">
                        <svg
                          viewBox="0 0 24 44"
                          className="w-full h-full overflow-visible"
                          aria-hidden="true"
                        >
                          <motion.circle
                            cx="12"
                            cy="4"
                            r="2.2"
                            fill="#ffffff"
                            stroke="#000000"
                            strokeWidth="1.25"
                            initial={{ opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.2, delay: 0.16 + idx * 0.16 }}
                          />
                          <motion.line
                            x1="12"
                            y1="6"
                            x2="12"
                            y2="37"
                            stroke="#000000"
                            strokeWidth="1.25"
                            initial={{ pathLength: 0, opacity: 0 }}
                            animate={{ pathLength: 1, opacity: 1 }}
                            transition={{
                              duration: 0.28,
                              delay: 0.18 + idx * 0.16,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                          />
                          <motion.path
                            d="M8.5 33L12 38.5L15.5 33"
                            fill="none"
                            stroke="#000000"
                            strokeWidth="1.25"
                            strokeLinecap="square"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.18, delay: 0.32 + idx * 0.16 }}
                          />
                        </svg>
                      </div>
                    )}
                  </div>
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
          <motion.div
            key={`step-detail-${selectedStep.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col min-h-[65vh]"
          >
            {/* Top Back Button to Flowchart */}
            <div className="flex items-center justify-start mb-10 sm:mb-12">
              <button
                type="button"
                onClick={() => onSelectStep(null)}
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
            </div>

            {/* Centered Detail Statement */}
            <div
              dir="ltr"
              className="flex-1 flex flex-col items-center justify-center px-2 py-8"
            >
              <div className="w-full max-w-2xl bg-white border border-black rounded-xl p-8 sm:p-12 text-center">
                <p className="font-latin text-xs sm:text-sm font-semibold tracking-wide text-neutral-500 mb-4">
                  {selectedStep.label}
                </p>
                <p className="font-latin text-lg sm:text-xl md:text-2xl font-medium tracking-tight text-black leading-relaxed text-balance">
                  {selectedStep.detailText}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
