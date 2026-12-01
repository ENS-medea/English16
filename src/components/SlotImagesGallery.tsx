import { useState } from 'react';
import { motion } from 'motion/react';
import type { SlotImage } from '../types/app';

interface SlotImagesGalleryProps {
  images: SlotImage[];
  isAdmin?: boolean;
  onDeleteImage?: (imageId: string) => void;
}

function isSafeImageUrl(url: string): boolean {
  if (url.startsWith('https://')) {
    try {
      return new URL(url).protocol === 'https:';
    } catch {
      return false;
    }
  }
  return /^\/uploads\/[a-f0-9-]+\.(png|jpg|jpeg|webp|gif)$/.test(url);
}

export function SlotImagesGallery({
  images,
  isAdmin = false,
  onDeleteImage,
}: SlotImagesGalleryProps) {
  const [loadedIds, setLoadedIds] = useState<Record<string, boolean>>({});
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [retryVersions, setRetryVersions] = useState<Record<string, number>>({});

  if (images.length === 0) {
    return null;
  }

  const handleRetry = (imageId: string) => {
    setFailedIds((prev) => ({ ...prev, [imageId]: false }));
    setLoadedIds((prev) => ({ ...prev, [imageId]: false }));
    setRetryVersions((prev) => ({ ...prev, [imageId]: (prev[imageId] ?? 0) + 1 }));
  };

  return (
    <section
      aria-label="الصور المضافة"
      className="mt-10 sm:mt-12 pt-8 border-t border-neutral-200 w-full max-w-xl mx-auto"
    >
      <div className="flex flex-col gap-6">
        {images.map((image, index) => {
          const isFailed = Boolean(failedIds[image.id]);
          const isLoaded = Boolean(loadedIds[image.id]);
          const isSafeUrl = isSafeImageUrl(image.url);
          const retryCount = retryVersions[image.id] ?? 0;
          const resolvedSrc =
            retryCount > 0
              ? `${image.url}${image.url.includes('?') ? '&' : '?'}retry=${retryCount}`
              : image.url;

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
                <div className="relative bg-neutral-50 min-h-[160px] flex items-center justify-center">
                  {!isLoaded && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center bg-neutral-50 text-xs text-neutral-500"
                    >
                      جاري تحميل الصورة...
                    </div>
                  )}
                  <img
                    ref={(el) => {
                      if (el && el.complete && el.naturalWidth > 0 && !isLoaded) {
                        queueMicrotask(() => {
                          setLoadedIds((prev) => (prev[image.id] ? prev : { ...prev, [image.id]: true }));
                        });
                      }
                    }}
                    src={resolvedSrc}
                    alt={image.caption || `صورة رقم ${index + 1}`}
                    referrerPolicy="no-referrer"
                    onLoad={() => {
                      setLoadedIds((prev) => ({ ...prev, [image.id]: true }));
                    }}
                    onError={() => {
                      setLoadedIds((prev) => ({ ...prev, [image.id]: true }));
                      setFailedIds((prev) => ({ ...prev, [image.id]: true }));
                    }}
                    className={`w-full h-auto max-h-[520px] object-contain block transition-opacity duration-200 ${
                      isLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </div>
              ) : (
                <div className="w-full min-h-[180px] bg-neutral-50 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <p className="text-sm text-neutral-700">تعذر تحميل الصورة</p>
                  {isSafeUrl && (
                    <button
                      type="button"
                      onClick={() => handleRetry(image.id)}
                      className="min-h-[36px] px-3.5 py-1.5 text-xs font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors cursor-pointer"
                    >
                      إعادة المحاولة
                    </button>
                  )}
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
