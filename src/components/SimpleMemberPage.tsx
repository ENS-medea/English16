import { motion } from 'motion/react';
import type { SlotImage } from '../types/app';
import { SlotImagesGallery } from './SlotImagesGallery';

interface SimpleMemberPageProps {
  memberName: string;
  images: SlotImage[];
  isAdmin: boolean;
  onDeleteImage: (imageId: string) => void;
  onBack: () => void;
}

export function SimpleMemberPage({
  memberName,
  images,
  isAdmin,
  onDeleteImage,
  onBack,
}: SimpleMemberPageProps) {
  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col">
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

      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="text-center mb-6"
      >
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-black">
          {memberName}
        </h1>
      </motion.header>

      {images.length === 0 ? (
        <div className="w-full max-w-md mx-auto mt-6 border border-neutral-300 rounded-xl p-8 text-center text-sm text-neutral-600">
          لا توجد صور مضافة في هذه الخانة بعد.
        </div>
      ) : (
        <SlotImagesGallery
          images={images}
          isAdmin={isAdmin}
          onDeleteImage={onDeleteImage}
        />
      )}
    </div>
  );
}
