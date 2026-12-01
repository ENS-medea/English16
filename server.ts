import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type SlotId = 'manar-shmini' | 'ahlam' | 'alaa' | 'fares' | 'manar-qara';
export type PageView = 'home' | SlotId;

export interface SlotImage {
  id: string;
  url: string;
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

interface StoredAdminHash {
  salt: string;
  hash: string;
}

interface PersistedAppState {
  adminPasscodeHash: StoredAdminHash | null;
  slotImages: Record<SlotId, SlotImage[]>;
  syncState: SyncNavigationState;
}

const VALID_SLOTS: SlotId[] = ['manar-shmini', 'ahlam', 'alaa', 'fares', 'manar-qara'];
const VALID_PAGES: PageView[] = ['home', ...VALID_SLOTS];

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STATE_FILE = path.resolve(DATA_DIR, 'app-state.json');

function isAllowedImageUrl(url: string): boolean {
  if (url.startsWith('https://')) {
    try {
      return new URL(url).protocol === 'https:';
    } catch {
      return false;
    }
  }
  return /^\/uploads\/[a-f0-9-]+\.(png|jpg|jpeg|webp|gif)$/.test(url);
}

function createDefaultState(): PersistedAppState {
  return {
    adminPasscodeHash: null,
    slotImages: {
      'manar-shmini': [],
      ahlam: [],
      alaa: [],
      fares: [],
      'manar-qara': [],
    },
    syncState: {
      currentPage: 'home',
      ahlamStepId: null,
      alaaNodeId: null,
      manarQaraStepId: null,
      updatedAt: Date.now(),
      sourceSessionId: 'server',
    },
  };
}

function loadPersistedState(): PersistedAppState {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      return createDefaultState();
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const defaults = createDefaultState();

    const slotImages = { ...defaults.slotImages };
    if (parsed.slotImages && typeof parsed.slotImages === 'object') {
      for (const slot of VALID_SLOTS) {
        const list = parsed.slotImages[slot];
        if (Array.isArray(list)) {
          slotImages[slot] = list.filter(
            (item): item is SlotImage =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.url === 'string' &&
              isAllowedImageUrl(item.url) &&
              typeof item.createdAt === 'number'
          );
        }
      }
    }

    const syncState: SyncNavigationState = {
      currentPage:
        parsed.syncState && VALID_PAGES.includes(parsed.syncState.currentPage)
          ? parsed.syncState.currentPage
          : 'home',
      ahlamStepId:
        parsed.syncState && typeof parsed.syncState.ahlamStepId === 'string'
          ? parsed.syncState.ahlamStepId
          : null,
      alaaNodeId:
        parsed.syncState && typeof parsed.syncState.alaaNodeId === 'string'
          ? parsed.syncState.alaaNodeId
          : null,
      manarQaraStepId:
        parsed.syncState && typeof parsed.syncState.manarQaraStepId === 'string'
          ? parsed.syncState.manarQaraStepId
          : null,
      updatedAt:
        parsed.syncState && typeof parsed.syncState.updatedAt === 'number'
          ? parsed.syncState.updatedAt
          : Date.now(),
      sourceSessionId: 'server',
    };

    return {
      adminPasscodeHash:
        parsed.adminPasscodeHash &&
        typeof parsed.adminPasscodeHash.salt === 'string' &&
        typeof parsed.adminPasscodeHash.hash === 'string'
          ? parsed.adminPasscodeHash
          : null,
      slotImages,
      syncState,
    };
  } catch (err) {
    console.error('Failed to load persisted state:', err);
    return createDefaultState();
  }
}

function ensureStorageReady(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  fs.accessSync(DATA_DIR, fs.constants.R_OK | fs.constants.W_OK);
  fs.accessSync(UPLOADS_DIR, fs.constants.R_OK | fs.constants.W_OK);
}

function savePersistedState(state: PersistedAppState): void {
  ensureStorageReady();
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, STATE_FILE);
}

let appState = loadPersistedState();

// Ephemeral in-memory fallback signing key when SESSION_SECRET env var is unset
const TOKEN_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const revokedTokenIds = new Set<string>();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function issueToken(): string {
  const payload = {
    jti: crypto.randomBytes(16).toString('hex'),
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): { jti: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      jti?: string;
      role?: string;
      exp?: number;
    };
    if (
      !parsed.jti ||
      parsed.role !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now() ||
      revokedTokenIds.has(parsed.jti)
    ) {
      return null;
    }
    return { jti: parsed.jti };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token || !verifyToken(token)) {
    res.status(401).json({ error: 'يجب تسجيل الدخول كمسؤول لتنفيذ هذا الإجراء.' });
    return;
  }
  next();
}

function hashPasscodeScrypt(passcode: string): StoredAdminHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasscodeScrypt(passcode: string, stored: StoredAdminHash): boolean {
  const derived = crypto.scryptSync(passcode, stored.salt, 64);
  const storedBuf = Buffer.from(stored.hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function verifyEnvPasscode(input: string, expected: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

// SSE connected clients
const sseClients = new Set<Response>();

function broadcastSse(eventName: string, data: unknown): void {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function sanitizeOptionalId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function hasValidImageSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === 'png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'gif') {
    return (
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    );
  }
  if (ext === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function parseBase64Image(
  input: string
): { base64Data: string; ext: string; buffer: Buffer } | null {
  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    input.trim()
  );
  if (!match) return null;
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const base64Data = match[2].replace(/\s+/g, '');

  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes === 0 || approxBytes > 15 * 1024 * 1024) {
    return null;
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
    return null;
  }
  if (!hasValidImageSignature(buffer, ext)) {
    return null;
  }
  return { base64Data, ext, buffer };
}

async function startServer() {
  try {
    ensureStorageReady();
  } catch (err) {
    console.error('Storage directory permission check failed:', err);
  }

  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );
  app.use('/uploads', (_req, res) => {
    res.status(404).json({ error: 'الصورة غير موجودة.' });
  });

  app.get('/api/auth/status', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const claimed = Boolean(appState.adminPasscodeHash);
    const token = extractBearerToken(req);
    const authenticated = Boolean(token && verifyToken(token));
    res.json({
      configured: envConfigured || claimed,
      envConfigured,
      authenticated,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    if (envConfigured || appState.adminPasscodeHash) {
      res.status(409).json({ error: 'تم إعداد كلمة مرور الإدارة مسبقاً.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 128) {
      res.status(400).json({ error: 'يرجى إدخال كلمة مرور لا تقل عن 4 أحرف.' });
      return;
    }

    try {
      appState.adminPasscodeHash = hashPasscodeScrypt(passcode);
      savePersistedState(appState);
      const token = issueToken();
      res.json({ token });
    } catch (err) {
      console.error('Failed to persist admin setup:', err);
      res.status(500).json({ error: 'تعذر حفظ كلمة المرور على الخادم. تحقق من صلاحيات الكتابة.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || passcode.length > 128) {
      res.status(400).json({ error: 'يرجى إدخال كلمة المرور.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let isValid = false;

    if (envPasscode) {
      isValid = verifyEnvPasscode(passcode, envPasscode);
    } else if (appState.adminPasscodeHash) {
      isValid = verifyPasscodeScrypt(passcode, appState.adminPasscodeHash);
    } else {
      res.status(400).json({ error: 'لم يتم إعداد كلمة مرور الإدارة بعد.' });
      return;
    }

    if (!isValid) {
      res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
      return;
    }

    const token = issueToken();
    res.json({ token });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const verified = verifyToken(token);
      if (verified) {
        revokedTokenIds.add(verified.jti);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/state', (_req, res) => {
    res.json({
      slotImages: appState.slotImages,
      syncState: appState.syncState,
      imgbbConfigured: Boolean(process.env.IMGBB_API_KEY?.trim()),
    });
  });

  app.get('/api/sync/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);

    res.write(
      `event: init\ndata: ${JSON.stringify({
        slotImages: appState.slotImages,
        syncState: appState.syncState,
      })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.post('/api/sync/navigate', requireAdmin, (req, res) => {
    const rawPage = req.body?.currentPage;
    if (typeof rawPage !== 'string' || !VALID_PAGES.includes(rawPage as PageView)) {
      res.status(400).json({ error: 'مسار الصفحة غير صالح.' });
      return;
    }

    const sourceSessionId =
      typeof req.body?.sourceSessionId === 'string' && req.body.sourceSessionId.length <= 64
        ? req.body.sourceSessionId
        : 'admin';

    const nextSync: SyncNavigationState = {
      currentPage: rawPage as PageView,
      ahlamStepId: sanitizeOptionalId(req.body?.ahlamStepId),
      alaaNodeId: sanitizeOptionalId(req.body?.alaaNodeId),
      manarQaraStepId: sanitizeOptionalId(req.body?.manarQaraStepId),
      updatedAt: Date.now(),
      sourceSessionId,
    };

    try {
      appState.syncState = nextSync;
      savePersistedState(appState);
      broadcastSse('navigation', nextSync);
      res.json({ syncState: nextSync });
    } catch (err) {
      console.error('Failed to persist navigation sync:', err);
      res.status(500).json({ error: 'تعذر حفظ حالة التنقل على الخادم.' });
    }
  });

  app.post('/api/upload-image', requireAdmin, async (req, res) => {
    const slotId = req.body?.slotId;
    if (typeof slotId !== 'string' || !VALID_SLOTS.includes(slotId as SlotId)) {
      res.status(400).json({ error: 'الخانة المحددة غير صالحة.' });
      return;
    }

    const imageInput = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    const parsedImage = parseBase64Image(imageInput);
    if (!parsedImage) {
      res.status(400).json({
        error:
          'الملف غير صالح أو يتجاوز 15 ميجابايت. الأنواع المسموحة: PNG وJPG وWEBP وGIF.',
      });
      return;
    }

    const caption =
      typeof req.body?.caption === 'string' ? req.body.caption.trim().slice(0, 120) : '';

    const imgbbKey = process.env.IMGBB_API_KEY?.trim();

    try {
      let storedUrl: string;

      if (imgbbKey) {
        const formBody = new URLSearchParams();
        formBody.set('key', imgbbKey);
        formBody.set('image', parsedImage.base64Data);

        const uploadResp = await fetch('https://api.imgbb.com/1/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
          signal: AbortSignal.timeout(20000),
        });

        const rawRespText = await uploadResp.text();
        let uploadJson: {
          success?: boolean;
          data?: { url?: string; display_url?: string };
          error?: { message?: string };
        } = {};
        try {
          uploadJson = JSON.parse(rawRespText);
        } catch {
          res.status(502).json({
            error: `استجابة غير متوقعة من خادم ImgBB (الحالة ${uploadResp.status}).`,
          });
          return;
        }

        const directUrl = uploadJson?.data?.display_url || uploadJson?.data?.url;
        if (!uploadResp.ok || !uploadJson?.success || !directUrl) {
          res.status(502).json({
            error: uploadJson?.error?.message || 'تعذر رفع الصورة إلى ImgBB. تحقق من مفتاح API.',
          });
          return;
        }

        const parsedUrl = new URL(directUrl);
        if (parsedUrl.protocol !== 'https:') {
          res.status(502).json({ error: 'رابط الصورة العائد من ImgBB غير صالح.' });
          return;
        }
        storedUrl = parsedUrl.toString();
      } else {
        ensureStorageReady();
        const fileName = `${crypto.randomUUID()}.${parsedImage.ext}`;
        const targetPath = path.resolve(UPLOADS_DIR, fileName);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: 'مسار الحفظ غير صالح.' });
          return;
        }
        fs.writeFileSync(targetPath, parsedImage.buffer);
        storedUrl = `/uploads/${fileName}`;
      }

      const newImage: SlotImage = {
        id: crypto.randomUUID(),
        url: storedUrl,
        caption,
        createdAt: Date.now(),
      };

      const typedSlot = slotId as SlotId;
      appState.slotImages[typedSlot] = [...appState.slotImages[typedSlot], newImage];
      savePersistedState(appState);

      broadcastSse('images_update', {
        slotId: typedSlot,
        images: appState.slotImages[typedSlot],
        slotImages: appState.slotImages,
      });

      res.json({ image: newImage, images: appState.slotImages[typedSlot] });
    } catch (err) {
      console.error('Upload image error:', err);
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      res.status(502).json({
        error: isTimeout
          ? 'انتهت مهلة الاتصال أثناء رفع الصورة. يرجى المحاولة مجدداً.'
          : 'حدث خطأ أثناء رفع وحفظ الصورة على الخادم.',
      });
    }
  });

  app.delete('/api/slots/:slotId/images/:imageId', requireAdmin, (req, res) => {
    const slotId = req.params.slotId;
    const imageId = req.params.imageId;
    if (!VALID_SLOTS.includes(slotId as SlotId)) {
      res.status(400).json({ error: 'الخانة المحددة غير صالحة.' });
      return;
    }

    try {
      const typedSlot = slotId as SlotId;
      const target = appState.slotImages[typedSlot].find((img) => img.id === imageId);
      if (target && target.url.startsWith('/uploads/')) {
        const fileName = path.basename(target.url);
        const targetPath = path.resolve(UPLOADS_DIR, fileName);
        if (targetPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
        }
      }

      appState.slotImages[typedSlot] = appState.slotImages[typedSlot].filter(
        (img) => img.id !== imageId
      );
      savePersistedState(appState);

      broadcastSse('images_update', {
        slotId: typedSlot,
        images: appState.slotImages[typedSlot],
        slotImages: appState.slotImages,
      });

      res.json({ images: appState.slotImages[typedSlot] });
    } catch (err) {
      console.error('Delete image error:', err);
      res.status(500).json({ error: 'تعذر حذف الصورة من الخادم.' });
    }
  });

  // Ensure /api/* errors always return JSON instead of Express HTML error pages
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API middleware error:', err);
    const errObj = err as { type?: string; status?: number };
    if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
      res.status(413).json({ error: 'حجم البيانات المرسلة كبير جداً. يرجى اختيار صورة أصغر.' });
      return;
    }
    if (errObj?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'صيغة البيانات المرسلة غير صالحة.' });
      return;
    }
    res.status(500).json({ error: 'حدث خطأ داخلي في الخادم.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/English16', express.static(distDir));
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
