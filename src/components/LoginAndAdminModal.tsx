import { useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { auth, formatFirebaseErrorAr, googleProvider } from '../firebase';
import { uploadSlotImageToFirebase } from '../services/firebaseAppService';
import { MEMBER_SLOTS, type SlotId, type SlotImage } from '../types/app';

interface LoginAndAdminModalProps {
  isOpen: boolean;
  currentUser: User | null;
  isAdmin: boolean;
  isCheckingAdmin: boolean;
  slotImages: Record<SlotId, SlotImage[]>;
  onClose: () => void;
  onDeleteImage: (slotId: SlotId, image: SlotImage) => Promise<void>;
  onNavigateToSlot: (slotId: SlotId) => void;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

interface PreparedImageUpload {
  blob: Blob;
  previewUrl: string;
  ext: 'png' | 'jpg' | 'webp' | 'gif';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid file result'));
      }
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function resolveExtensionFromMime(mime: string): 'png' | 'jpg' | 'webp' | 'gif' {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  return 'jpg';
}

async function prepareImageForFirebaseUpload(file: File): Promise<PreparedImageUpload> {
  const mime = file.type.toLowerCase();
  const rawDataUrl = await readFileAsDataUrl(file);

  if (mime === 'image/gif' && file.size <= 10 * 1024 * 1024) {
    return {
      blob: file,
      previewUrl: rawDataUrl,
      ext: 'gif',
    };
  }

  const needsOptimization = !ALLOWED_IMAGE_MIME.has(mime) || file.size > 2.5 * 1024 * 1024;
  if (!needsOptimization) {
    return {
      blob: file,
      previewUrl: rawDataUrl,
      ext: resolveExtensionFromMime(mime),
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 2000;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          blob: file,
          previewUrl: rawDataUrl,
          ext: resolveExtensionFromMime(mime),
        });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = mime === 'image/png' ? 'image/png' : 'image/jpeg';
      const outputExt = outputMime === 'image/png' ? 'png' : 'jpg';
      const previewUrl = canvas.toDataURL(outputMime, 0.88);

      canvas.toBlob(
        (convertedBlob) => {
          if (convertedBlob) {
            resolve({ blob: convertedBlob, previewUrl, ext: outputExt });
          } else {
            resolve({
              blob: file,
              previewUrl: rawDataUrl,
              ext: resolveExtensionFromMime(mime),
            });
          }
        },
        outputMime,
        0.88
      );
    };
    img.onerror = () =>
      resolve({
        blob: file,
        previewUrl: rawDataUrl,
        ext: resolveExtensionFromMime(mime),
      });
    img.src = rawDataUrl;
  });
}

export function LoginAndAdminModal({
  isOpen,
  currentUser,
  isAdmin,
  isCheckingAdmin,
  slotImages,
  onClose,
  onDeleteImage,
  onNavigateToSlot,
}: LoginAndAdminModalProps) {
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [selectedSlotId, setSelectedSlotId] = useState<SlotId>('manar-shmini');
  const [caption, setCaption] = useState('');
  const [preparedFile, setPreparedFile] = useState<PreparedImageUpload | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setUploadStatus(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(formatFirebaseErrorAr(error, 'تعذر إتمام تسجيل الدخول عبر Google.'));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setUploadStatus(null);
    try {
      await signOut(auth);
      onClose();
    } catch (error) {
      setAuthError(formatFirebaseErrorAr(error, 'تعذر تسجيل الخروج.'));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadStatus(null);
    const file = e.target.files?.[0];
    if (!file) {
      setPreparedFile(null);
      setSelectedFileName('');
      return;
    }

    if (file.type && !file.type.startsWith('image/')) {
      setUploadStatus({
        type: 'error',
        message: 'يرجى اختيار ملف صورة صالح فقط (PNG أو JPG أو WEBP أو GIF).',
      });
      setPreparedFile(null);
      setSelectedFileName('');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setUploadStatus({
        type: 'error',
        message: 'حجم الصورة يتجاوز الحد الأقصى المسموح (20 ميجابايت).',
      });
      setPreparedFile(null);
      setSelectedFileName('');
      return;
    }

    setIsPreparingFile(true);
    try {
      const prepared = await prepareImageForFirebaseUpload(file);
      setPreparedFile(prepared);
      setSelectedFileName(file.name);
    } catch {
      setUploadStatus({
        type: 'error',
        message: 'تعذر قراءة ملف الصورة المختار. يرجى اختيار صورة أخرى.',
      });
      setPreparedFile(null);
      setSelectedFileName('');
    } finally {
      setIsPreparingFile(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isAdmin) return;
    if (!preparedFile) {
      setUploadStatus({ type: 'error', message: 'يرجى اختيار صورة أولاً.' });
      return;
    }

    setIsUploading(true);
    setUploadStatus(null);
    try {
      await uploadSlotImageToFirebase({
        slotId: selectedSlotId,
        blob: preparedFile.blob,
        ext: preparedFile.ext,
        caption,
      });

      setPreparedFile(null);
      setSelectedFileName('');
      setCaption('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploadStatus({
        type: 'success',
        message: 'تم رفع الصورة وحفظها في Firebase ومزامنتها لجميع الأجهزة.',
      });
    } catch (error) {
      setUploadStatus({
        type: 'error',
        message: formatFirebaseErrorAr(error, 'تعذر رفع الصورة وحفظها في Firebase.'),
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteClick = async (image: SlotImage) => {
    setDeletingImageId(image.id);
    setUploadStatus(null);
    try {
      await onDeleteImage(selectedSlotId, image);
    } catch (error) {
      setUploadStatus({
        type: 'error',
        message: formatFirebaseErrorAr(error, 'تعذر حذف الصورة من قاعدة البيانات.'),
      });
    } finally {
      setDeletingImageId(null);
    }
  };

  const currentSlotImages = slotImages[selectedSlotId] ?? [];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white text-black border border-black rounded-2xl p-6 sm:p-8"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-200">
              <h2 id="admin-modal-title" className="text-lg sm:text-xl font-bold text-black">
                {currentUser && isAdmin ? 'لوحة الإدارة وإضافة الصور' : 'تسجيل الدخول'}
              </h2>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {!currentUser ? (
              <div className="mt-6 space-y-5">
                <p className="text-sm text-neutral-700 leading-relaxed">
                  سجّل الدخول بحساب Google المعتمد للإدارة لإضافة الصور أو حذفها ومزامنة التنقل بين
                  جميع الأجهزة المتصلة عبر Firebase.
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="p-3.5 border border-black bg-neutral-100 text-sm text-black rounded-lg leading-relaxed"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full min-h-[48px] px-5 py-3 text-sm sm:text-base font-medium text-white bg-black hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}
                </button>
              </div>
            ) : isCheckingAdmin ? (
              <div className="py-10 text-center text-sm text-neutral-600">
                جاري التحقق من صلاحيات الإدارة...
              </div>
            ) : !isAdmin ? (
              <div className="mt-6 space-y-5">
                <div
                  role="alert"
                  className="p-4 border border-black bg-neutral-100 text-sm text-black rounded-lg leading-relaxed"
                >
                  الحساب المسجل ({currentUser.email || currentUser.uid}) لا يملك صلاحية الإدارة في
                  قاعدة البيانات. يرجى تسجيل الدخول بحساب الإدارة المعتمد.
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="p-3 border border-black bg-neutral-100 text-sm text-black rounded-lg"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="w-full min-h-[44px] px-4 py-2 text-sm font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors cursor-pointer"
                >
                  تسجيل الخروج وتبديل الحساب
                </button>
              </div>
            ) : (
              /* Authenticated Admin Panel */
              <div className="mt-6 space-y-6">
                <div className="p-3.5 border border-neutral-300 rounded-xl text-xs sm:text-sm text-neutral-700 leading-relaxed">
                  وضع الإدارة مفعّل ({currentUser.email}). أي تنقل أو إضافة صورة سيُحفظ في
                  Firebase ويظهر فوراً على جميع الأجهزة المتصلة.
                </div>

                {/* 5 Slot Selector */}
                <div>
                  <p className="text-sm font-semibold text-black mb-2.5">
                    اختر الخانة لإضافة الصور:
                  </p>
                  <div className="flex flex-col gap-2">
                    {MEMBER_SLOTS.map((slot) => {
                      const isSelected = selectedSlotId === slot.id;
                      const count = (slotImages[slot.id] ?? []).length;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setUploadStatus(null);
                          }}
                          className={`w-full min-h-[44px] px-4 py-2.5 border border-black rounded-lg text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-black text-white'
                              : 'bg-white text-black hover:bg-neutral-100'
                          }`}
                        >
                          <span>{slot.name}</span>
                          <span className="text-xs tabular-nums opacity-80">{count} صور</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Upload Form */}
                <form
                  onSubmit={handleUploadSubmit}
                  className="pt-4 border-t border-neutral-200 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="slot-image-file"
                      className="block text-sm font-semibold text-black mb-2"
                    >
                      اختر صورة للرفع
                    </label>
                    <input
                      ref={fileInputRef}
                      id="slot-image-file"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="block w-full text-sm text-black file:ml-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-black file:text-xs file:font-medium file:bg-white file:text-black hover:file:bg-black hover:file:text-white file:cursor-pointer"
                    />
                    {isPreparingFile && (
                      <p className="mt-2 text-xs text-neutral-600">جاري تجهيز الصورة...</p>
                    )}
                    {selectedFileName && !isPreparingFile && (
                      <p className="mt-1.5 text-xs text-neutral-600 truncate">
                        الملف المختار: {selectedFileName}
                      </p>
                    )}
                    {preparedFile && !isPreparingFile && (
                      <div className="mt-3 border border-neutral-300 rounded-xl overflow-hidden bg-neutral-50">
                        <img
                          src={preparedFile.previewUrl}
                          alt="معاينة الصورة المختارة"
                          className="w-full max-h-44 object-contain"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="slot-image-caption"
                      className="block text-sm font-semibold text-black mb-1.5"
                    >
                      وصف قصير (اختياري)
                    </label>
                    <input
                      id="slot-image-caption"
                      type="text"
                      maxLength={120}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="عنوان أو تعليق قصير للصورة..."
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-black bg-white border border-neutral-300 rounded-lg focus:border-black focus:outline-none"
                    />
                  </div>

                  {uploadStatus && (
                    <div
                      role="status"
                      className={`p-3 rounded-lg border text-xs sm:text-sm leading-relaxed ${
                        uploadStatus.type === 'error'
                          ? 'border-black bg-neutral-100 text-black'
                          : 'border-black bg-white text-black'
                      }`}
                    >
                      {uploadStatus.message}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={isUploading || isPreparingFile}
                      className="flex-1 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-black hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isUploading ? 'جاري الرفع والمزامنة...' : 'رفع وإضافة الصورة'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onNavigateToSlot(selectedSlotId);
                        onClose();
                      }}
                      className="min-h-[44px] px-4 py-2 text-sm font-medium text-black bg-white border border-black hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                    >
                      فتح الخانة
                    </button>
                  </div>
                </form>

                {/* Current Images in Selected Slot (Stacked Vertically) */}
                {currentSlotImages.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 space-y-3">
                    <p className="text-sm font-semibold text-black">
                      الصور المضافة في هذه الخانة ({currentSlotImages.length})
                    </p>
                    <div className="flex flex-col gap-3">
                      {currentSlotImages.map((img, idx) => (
                        <div
                          key={img.id}
                          className="border border-neutral-300 rounded-xl overflow-hidden bg-white"
                        >
                          <img
                            src={img.url}
                            alt={img.caption || `صورة ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-48 object-contain bg-neutral-50"
                          />
                          <div className="px-3 py-2 border-t border-neutral-200 flex items-center justify-between gap-2">
                            <span className="text-xs text-neutral-700 truncate">
                              {img.caption || `صورة ${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              disabled={deletingImageId === img.id}
                              onClick={() => void handleDeleteClick(img)}
                              className="min-h-[32px] px-2.5 py-1 text-xs font-medium text-black border border-black rounded hover:bg-black hover:text-white transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              {deletingImageId === img.id ? 'جاري الحذف...' : 'حذف'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-neutral-200 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors cursor-pointer"
                  >
                    تسجيل الخروج
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
