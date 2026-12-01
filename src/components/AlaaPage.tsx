import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SlotImage } from '../types/app';
import { SlotImagesGallery } from './SlotImagesGallery';

interface AlaaPageProps {
  activeNodeId: AlaaNode['id'] | null;
  onSelectNode: (nodeId: AlaaNode['id'] | null) => void;
  images?: SlotImage[];
  isAdmin?: boolean;
  onDeleteImage?: (imageId: string) => void;
  onBack: () => void;
}

export interface AlaaNode {
  id: 'detective' | 'mystery-box' | 'mini-market';
  number: '01' | '02' | '03';
  title: string;
  detailText: string;
}

const ALAA_NODES: AlaaNode[] = [
  {
    id: 'detective',
    number: '01',
    title: 'The Classroom Detective',
    detailText:
      'A pupil steps out, a classmate changes one detail (e.g., adds a hat), and the detective spots and describes the change in English ("He is wearing a blue hat").',
  },
  {
    id: 'mystery-box',
    number: '02',
    title: 'The Mystery Box',
    detailText:
      'A pupil feels a hidden object inside a box without looking, describes its shape/texture to reinforce memory through touch, and names it ("It is round and soft... It\'s a ball!").',
  },
  {
    id: 'mini-market',
    number: '03',
    title: 'Mini-Market Roleplay',
    detailText:
      'Pupils act as buyers and sellers using toy items and play money ("How much is this apple?") to practice numbers and real conversation naturally.',
  },
];

export function AlaaPage({
  activeNodeId,
  onSelectNode,
  images = [],
  isAdmin = false,
  onDeleteImage,
  onBack,
}: AlaaPageProps) {
  const [hoveredNodeId, setHoveredNodeId] = useState<AlaaNode['id'] | null>(null);

  const activeNode = ALAA_NODES.find((node) => node.id === activeNodeId) ?? null;

  const openNode = (id: AlaaNode['id']) => {
    onSelectNode(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col">
      <AnimatePresence mode="wait">
        {activeNode === null ? (
          <motion.div
            key="alaa-constellation"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col"
          >
            {/* Top Back Bar */}
            <div className="flex items-center justify-between gap-4 mb-8 sm:mb-10">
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

              <span className="font-latin text-xs font-medium tracking-wide text-neutral-500 tabular-nums">
                03 Nodes
              </span>
            </div>

            {/* Header */}
            <motion.header
              dir="ltr"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="text-center mb-8 sm:mb-12"
            >
              <h1 className="font-latin text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-black text-balance">
                Examples of Learning by Doing
              </h1>
            </motion.header>

            {/* Desktop Interactive Geometric Constellation */}
            <section
              aria-label="Interactive activity constellation"
              dir="ltr"
              className="hidden md:block relative w-full h-[460px] border border-black rounded-2xl bg-white overflow-hidden"
            >
              {/* Architectural Orbital & Vector Connection Layer */}
              <svg
                viewBox="0 0 800 460"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {/* Outer & inner orbital rings */}
                <motion.circle
                  cx="400"
                  cy="235"
                  r="175"
                  fill="none"
                  stroke="#E5E5E5"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                />
                <motion.circle
                  cx="400"
                  cy="235"
                  r="105"
                  fill="none"
                  stroke="#D4D4D4"
                  strokeWidth="1"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                />

                {/* Crosshair axis ticks */}
                <line x1="400" y1="24" x2="400" y2="436" stroke="#F0F0F0" strokeWidth="1" />
                <line x1="60" y1="235" x2="740" y2="235" stroke="#F0F0F0" strokeWidth="1" />

                {/* Triangle Constellation Connectors: Node 1 (400, 108) <-> Node 2 (205, 336) <-> Node 3 (595, 336) */}
                {/* Edge 1-2 */}
                <motion.line
                  x1="400"
                  y1="108"
                  x2="205"
                  y2="336"
                  stroke={
                    hoveredNodeId === 'detective' || hoveredNodeId === 'mystery-box'
                      ? '#000000'
                      : '#737373'
                  }
                  strokeWidth={
                    hoveredNodeId === 'detective' || hoveredNodeId === 'mystery-box' ? '1.75' : '1'
                  }
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.2 }}
                />
                {/* Edge 2-3 */}
                <motion.line
                  x1="205"
                  y1="336"
                  x2="595"
                  y2="336"
                  stroke={
                    hoveredNodeId === 'mystery-box' || hoveredNodeId === 'mini-market'
                      ? '#000000'
                      : '#737373'
                  }
                  strokeWidth={
                    hoveredNodeId === 'mystery-box' || hoveredNodeId === 'mini-market' ? '1.75' : '1'
                  }
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.32 }}
                />
                {/* Edge 3-1 */}
                <motion.line
                  x1="595"
                  y1="336"
                  x2="400"
                  y2="108"
                  stroke={
                    hoveredNodeId === 'mini-market' || hoveredNodeId === 'detective'
                      ? '#000000'
                      : '#737373'
                  }
                  strokeWidth={
                    hoveredNodeId === 'mini-market' || hoveredNodeId === 'detective' ? '1.75' : '1'
                  }
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.44 }}
                />

                {/* Traveling Monochrome Pulse Dots along edges */}
                <motion.circle
                  r="3"
                  fill="#000000"
                  animate={{
                    cx: [400, 205, 595, 400],
                    cy: [108, 336, 336, 108],
                  }}
                  transition={{
                    duration: 8,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />
                <motion.circle
                  r="2.5"
                  fill="#ffffff"
                  stroke="#000000"
                  strokeWidth="1.5"
                  animate={{
                    cx: [595, 400, 205, 595],
                    cy: [336, 108, 336, 336],
                  }}
                  transition={{
                    duration: 8,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />

                {/* Center Geometric Hub */}
                <circle cx="400" cy="235" r="5" fill="#000000" />
                <circle cx="400" cy="235" r="14" fill="none" stroke="#000000" strokeWidth="1" />
              </svg>

              {/* Corner Registration Crosshairs */}
              <span
                aria-hidden="true"
                className="absolute top-3 left-3 w-3 h-3 border-t border-l border-black"
              />
              <span
                aria-hidden="true"
                className="absolute top-3 right-3 w-3 h-3 border-t border-r border-black"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-3 left-3 w-3 h-3 border-b border-l border-black"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-3 right-3 w-3 h-3 border-b border-r border-black"
              />

              {/* Node 01: Top Center */}
              <div className="absolute left-1/2 top-[56px] -translate-x-1/2">
                <ConstellationNodeButton
                  node={ALAA_NODES[0]}
                  delay={0.12}
                  onHover={setHoveredNodeId}
                  onClick={() => openNode(ALAA_NODES[0].id)}
                />
              </div>

              {/* Node 02: Bottom Left */}
              <div className="absolute left-[64px] lg:left-[88px] bottom-[56px]">
                <ConstellationNodeButton
                  node={ALAA_NODES[1]}
                  delay={0.24}
                  onHover={setHoveredNodeId}
                  onClick={() => openNode(ALAA_NODES[1].id)}
                />
              </div>

              {/* Node 03: Bottom Right */}
              <div className="absolute right-[64px] lg:right-[88px] bottom-[56px]">
                <ConstellationNodeButton
                  node={ALAA_NODES[2]}
                  delay={0.36}
                  onHover={setHoveredNodeId}
                  onClick={() => openNode(ALAA_NODES[2].id)}
                />
              </div>
            </section>

            {/* Mobile Architectural Orbital Grid */}
            <section
              aria-label="Interactive activity constellation"
              dir="ltr"
              className="md:hidden relative w-full border border-black rounded-2xl bg-white p-5 sm:p-6 overflow-hidden"
            >
              {/* Subtle vertical geometric orbital backdrop */}
              <svg
                viewBox="0 0 320 420"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="160"
                  cy="210"
                  r="130"
                  fill="none"
                  stroke="#E5E5E5"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <line x1="160" y1="36" x2="160" y2="384" stroke="#525252" strokeWidth="1" />
                <motion.circle
                  cx="160"
                  r="3"
                  fill="#000000"
                  animate={{ cy: [52, 368, 52] }}
                  transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                />
              </svg>

              <div className="relative z-10 flex flex-col gap-6">
                {ALAA_NODES.map((node, idx) => (
                  <motion.button
                    key={node.id}
                    type="button"
                    onClick={() => openNode(node.id)}
                    initial={{ opacity: 0, scale: 0.92, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{
                      duration: 0.36,
                      delay: 0.1 + idx * 0.12,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full min-h-[84px] bg-white text-black border border-black rounded-xl p-4 text-left flex items-center justify-between gap-4 hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 group"
                  >
                    <div className="space-y-1">
                      <span className="font-latin block text-xs font-semibold tabular-nums text-neutral-500 group-hover:text-neutral-300">
                        {node.number}
                      </span>
                      <span className="font-latin block text-base font-semibold tracking-tight">
                        {node.title}
                      </span>
                    </div>

                    <span className="w-8 h-8 rounded-lg border border-current flex items-center justify-center shrink-0">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path
                          d="M6 3.5L10.5 8L6 12.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="square"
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
          /* Cinematic Slide-Up Editorial Spotlight Detail View */
          <motion.div
            key={`alaa-detail-${activeNode.id}`}
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.985 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col min-h-[70vh]"
          >
            {/* Top Navigation Bar */}
            <div className="flex items-center justify-between gap-4 mb-8 sm:mb-12">
              <button
                type="button"
                onClick={() => onSelectNode(null)}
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
                {activeNode.number} / 03
              </span>
            </div>

            {/* Editorial Spotlight Card with Double Hairline Borders */}
            <div dir="ltr" className="flex-1 flex items-center justify-center py-4 sm:py-8">
              <div className="w-full max-w-2xl border border-black p-1.5 sm:p-2 bg-white">
                <div className="relative border border-black px-6 py-12 sm:px-12 sm:py-16 overflow-hidden bg-white">
                  {/* Large Geometric Background Step Numeral */}
                  <span
                    aria-hidden="true"
                    className="font-latin select-none pointer-events-none absolute -top-4 right-4 sm:right-8 text-[7.5rem] sm:text-[10.5rem] font-bold leading-none tracking-tighter text-neutral-100 tabular-nums"
                  >
                    {activeNode.number}
                  </span>

                  {/* Subtle Corner Ticks */}
                  <span
                    aria-hidden="true"
                    className="absolute top-3 left-3 w-2.5 h-2.5 border-t border-l border-black"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-3 right-3 w-2.5 h-2.5 border-b border-r border-black"
                  />

                  <div className="relative z-10 space-y-6">
                    <div className="flex items-center gap-3">
                      <span className="font-latin text-xs sm:text-sm font-bold tabular-nums px-2.5 py-1 border border-black text-black">
                        {activeNode.number}
                      </span>
                      <h2 className="font-latin text-lg sm:text-xl font-bold tracking-tight text-black">
                        {activeNode.title}
                      </h2>
                    </div>

                    <div className="h-px w-full bg-neutral-200" />

                    <p className="font-latin text-xl sm:text-2xl md:text-[1.7rem] font-medium tracking-tight text-black leading-relaxed text-balance">
                      {activeNode.detailText}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ConstellationNodeButtonProps {
  node: AlaaNode;
  delay: number;
  onHover: (id: AlaaNode['id'] | null) => void;
  onClick: () => void;
}

function ConstellationNodeButton({
  node,
  delay,
  onHover,
  onClick,
}: ConstellationNodeButtonProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(node.id)}
      onBlur={() => onHover(null)}
      initial={{ opacity: 0, scale: 0.88, rotateX: 16 }}
      animate={{ opacity: 1, scale: 1, rotateX: 0 }}
      transition={{ duration: 0.42, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="group relative w-60 lg:w-64 min-h-[98px] bg-white text-black border border-black rounded-xl px-5 py-4 text-left hover:bg-black hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 shadow-[0_1px_0_0_#000000]"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-latin text-xs font-bold tabular-nums text-neutral-500 group-hover:text-neutral-300">
          {node.number}
        </span>
        <span className="w-2 h-2 border border-current rotate-45 transition-transform duration-200 group-hover:rotate-90" />
      </div>
      <span className="font-latin block text-base font-semibold tracking-tight leading-snug">
        {node.title}
      </span>
    </motion.button>
  );
}
