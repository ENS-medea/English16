import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MEMBER_SLOTS, type SlotId, type SlotImage } from '../types/app';

interface LoginAndAdminModalProps {
  isOpen: boolean;
  adminToken: string | null;
  slotImages: Record<SlotId, SlotImage[]>;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
  onSessionExpired: (reason?: string) => void;
  onLogout: () => void;
  onImageAdded: (slotId: SlotId, images: SlotImage[]) => void;
  onDeleteImage: (slotId: SlotId, imageId: string) => Promise<void>;
  onNavigateToSlot: (slotId: SlotId) => void;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

async function readApiJson<T>(resp: Response): Promise<T & { error?: string }> {
  const text = await resp.text();
  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    return {
      error: `تعذر قراءة استجابة الخادم (الحالة ${resp.status}).`,
    } as T & { error?: string };
  }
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

async function prepareImageForUpload(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const mime = file.type.toLowerCase();

  // Keep animated GIFs intact if within size limit
  if (mime === 'image/gif' && file.size <= 10 * 1024 * 1024) {
    return rawDataUrl;
  }

  // Normalize non-standard image types or compress large photos (> 2.5MB) smoothly
  const needsOptimization = !ALLOWED_IMAGE_MIME.has(mime) || file.size > 2.5 * 1024 * 1024;
  if (!needsOptimization) {
    return rawDataUrl;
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
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = mime === 'image/png' ? 'image/png' : 'image/jpeg';
      const compressed = canvas.toDataURL(outputMime, 0.88);
      resolve(compressed);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function LoginAndAdminModal({
  isOpen,
  adminToken,
  slotImages,
  onClose,
  onAuthenticated,
  onSessionExpired,
  onLogout,
  onImageAdded,
  onDeleteImage,
  onNavigateToSlot,
}: LoginAndAdminModalProps) {
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean | null>(null);
  const [isCheckingAuthStatus, setIsCheckingAuthStatus] = useState(false);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const [selectedSlotId, setSelectedSlotId] = useState<SlotId>('manar-shmini');
  const [caption, setCaption] = useState('');
  const [selectedFileData, setSelectedFileData] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const checkAuthStatus = useCallback(async () => {
    setIsCheckingAuthStatus(true);
    setAuthStatusError(null);
    try {
      const resp = await fetch('/api/auth/status');
      const data = await readApiJson<{ configured?: boolean }>(resp);
      if (!resp.ok) {
        setAuthStatusError(data.error || 'تعذر التحقق من حالة الخادم.');
        return;
      }
      setPasscodeConfigured(Boolean(data.configured));
    } catch {
      setAuthStatusError('تعذر الاتصال بالخادم. تأكد من عمل الخادم ثم أعد المحاولة.');
    } finally {
      setIsCheckingAuthStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setPasscodeInput('');
    setUploadStatus(null);

    if (!adminToken) {
      void checkAuthStatus();
    }
  }, [isOpen, adminToken, checkAuthStatus]);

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

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcodeInput.trim()) {
      setAuthError('يرجى إدخال كلمة المرور.');
      return;
    }

    setIsSubmittingAuth(true);
    try {
      const endpoint = passcodeConfigured === false ? '/api/auth/setup' : '/api/auth/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });

      const data = await readApiJson<{ token?: string }>(resp);
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'تعذر تسجيل الدخول.');
        return;
      }

      setPasscodeConfigured(true);
      setPasscodeInput('');
      onAuthenticated(data.token);
    } catch {
      setAuthError('حدث خطأ في الشبكة أثناء الاتصال بالخادم.');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadStatus(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFileData(null);
      setSelectedFileName('');
      return;
    }

    if (file.type && !file.type.startsWith('image/')) {
      setUploadStatus({
        type: 'error',
        message: 'يرجى اختيار ملف صورة صالح فقط (PNG أو JPG أو WEBP أو GIF).',
      });
      setSelectedFileData(null);
      setSelectedFileName('');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setUploadStatus({
        type: 'error',
        message: 'حجم الصورة يتجاوز الحد الأقصى المسموح (20 ميجابايت).',
      });
      setSelectedFileData(null);
      setSelectedFileName('');
      return;
    }

    setIsPreparingFile(true);
    try {
      const preparedDataUrl = await prepareImageForUpload(file);
      setSelectedFileData(preparedDataUrl);
      setSelectedFileName(file.name);
    } catch {
      setUploadStatus({
        type: 'error',
        message: 'تعذر قراءة ملف الصورة المختار. يرجى اختيار صورة أخرى.',
      });
      setSelectedFileData(null);
      setSelectedFileName('');
    } finally {
      setIsPreparingFile(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!selectedFileData) {
      setUploadStatus({ type: 'error', message: 'يرجى اختيار صورة أولاً.' });
      return;
    }

    setIsUploading(true);
    setUploadStatus(null);
    try {
      const resp = await fetch('/api/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slotId: selectedSlotId,
          imageBase64: selectedFileData,
          caption: caption.trim(),
        }),
      });

      const data = await readApiJson<{ images?: SlotImage[] }>(resp);

      if (resp.status === 401) {
        onSessionExpired('انتهت صلاحية جلسة الإدارة. يرجى تسجيل الدخول مجدداً.');
        return;
      }

      if (!resp.ok || !data.images) {
        setUploadStatus({
          type: 'error',
          message: data.error || 'تعذر رفع الصورة إلى الخادم.',
        });
        return;
      }

      onImageAdded(selectedSlotId, data.images);
      setSelectedFileData(null);
      setSelectedFileName('');
      setCaption('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploadStatus({
        type: 'success',
        message: 'تم رفع الصورة وحفظها ومزامنتها لجميع الأجهزة.',
      });
    } catch {
      setUploadStatus({
        type: 'error',
        message: 'تعذر الاتصال بالخادم أثناء رفع الصورة. تأكد من استقرار الشبكة.',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteClick = async (imageId: string) => {
    setDeletingImageId(imageId);
    setUploadStatus(null);
    try {
      await onDeleteImage(selectedSlotId, imageId);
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
                {adminToken
                  ? 'لوحة الإدارة وإضافة الصور'
                  : passcodeConfigured === false
                    ? 'إعداد كلمة مرور الإدارة'
                    : 'تسجيل الدخول'}
              </h2>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-black bg-white border border-black rounded-lg hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {!adminToken ? (
              isCheckingAuthStatus ? (
                <div className="py-10 text-center text-sm text-neutral-600">
                  جاري الاتصال بالخادم...
                </div>
              ) : authStatusError ? (
                <div className="mt-6 space-y-4">
                  <div
                    role="alert"
                    className="p-3.5 border border-black bg-neutral-100 text-sm text-black rounded-lg leading-relaxed"
                  >
                    {authStatusError}
                  </div>
                  <button
                    type="button"
                    onClick={() => void checkAuthStatus()}
                    className="w-full min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-black hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAuthSubmit} className="mt-6 space-y-5">
                  {passcodeConfigured === false && (
                    <p className="text-sm text-neutral-700 leading-relaxed">
                      لم يتم ضبط كلمة مرور الإدارة في إعدادات السيرفر بعد. أدخل كلمة المرور التي
                      ترغب باعتمادها لإدارة الموقع ومزامنة الأجهزة.
                    </p>
                  )}

                  <div>
                    <label
                      htmlFor="admin-passcode-input"
                      className="block text-sm font-semibold text-black mb-2"
                    >
                      كلمة المرور
                    </label>
                    <input
                      id="admin-passcode-input"
                      type="password"
                      autoFocus
                      value={passcodeInput}
                      onChange={(e) => {
                        setPasscodeInput(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="أدخل كلمة المرور..."
                      className="w-full min-h-[48px] px-4 py-2.5 text-base text-black bg-white border border-black rounded-lg focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2"
                    />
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
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="w-full min-h-[48px] px-5 py-3 text-sm sm:text-base font-medium text-white bg-black hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingAuth
                      ? 'جاري التحقق...'
                      : passcodeConfigured === false
                        ? 'اعتماد كلمة المرور والدخول'
                        : 'دخول'}
                  </button>
                </form>
              )
            ) : (
              /* Authenticated Admin Panel */
              <div className="mt-6 space-y-6">
                <div className="p-3.5 border border-neutral-300 rounded-xl text-xs sm:text-sm text-neutral-700 leading-relaxed">
                  وضع الإدارة مفعّل على هذا الجهاز. أي تنقل أو إضافة صورة سيظهر فوراً على جميع
                  الأجهزة الأخرى المتصلة بالموقع.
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
                    {selectedFileData && !isPreparingFile && (
                      <div className="mt-3 border border-neutral-300 rounded-xl overflow-hidden bg-neutral-50">
                        <img
                          src={selectedFileData}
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
                              onClick={() => void handleDeleteClick(img.id)}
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
                    onClick={onLogout}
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
