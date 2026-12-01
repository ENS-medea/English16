import { useState } from 'react';
import { motion } from 'motion/react';
import type { SlotImage } from '../types/app';

interface SlotImagesGalleryProps {
  images: SlotImage[];
  isAdmin?: boolean;
  onDeleteImage?: (imageId: string) => void;
}

export function SlotImagesGallery({
  images,
  isAdmin = false,
  onDeleteImage,
}: SlotImagesGalleryProps) {
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  if (images.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="الصور المضافة"
      className="mt-10 sm:mt-12 pt-8 border-t border-neutral-200 w-full max-w-xl mx-auto"
    >
      <div className="flex flex-col gap-6">
        {images.map((image, index) => {
          const isFailed = Boolean(failedIds[image.id]);
          const isSafeUrl =
            image.url.startsWith('https://') ||
            /^\/uploads\/[a-f0-9-]+\.(png|jpg|jpeg|webp|gif)$/.test(image.url);

          return (
            <motion.figure
              key={image.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.28,
                delay: Math.min(index * 0.06, 0.3),
                ease: [0.16, 1, 0.3, 1],
              }}
              className="bg-white border border-black rounded-xl overflow-hidden"
            >
              {isSafeUrl && !isFailed ? (
                <img
                  src={image.url}
                  alt={image.caption || `صورة رقم ${index + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedIds((prev) => ({
                      ...prev,
                      [image.id]: true,
                    }))
                  }
                  className="w-full h-auto max-h-[520px] object-contain bg-neutral-50 block"
                />
              ) : (
                <div className="w-full min-h-[180px] bg-neutral-50 flex items-center justify-center p-6 text-sm text-neutral-600">
                  تعذر عرض الصورة
                </div>
              )}

              {(image.caption || isAdmin) && (
                <figcaption className="px-4 py-3 border-t border-neutral-200 flex items-center justify-between gap-3 bg-white">
                  <span className="text-sm text-neutral-800 leading-relaxed">
                    {image.caption || `صورة ${index + 1}`}
                  </span>

                  {isAdmin && onDeleteImage && (
                    <button
                      type="button"
                      onClick={() => onDeleteImage(image.id)}
                      className="min-h-[36px] px-3 py-1 text-xs font-medium text-black bg-white border border-black rounded-md hover:bg-black hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      حذف
                    </button>
                  )}
                </figcaption>
              )}
            </motion.figure>
          );
        })}
      </div>
    </section>
  );
}
