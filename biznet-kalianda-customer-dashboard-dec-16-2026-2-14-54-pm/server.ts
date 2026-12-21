import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createEmployeeAccount,
  deleteEmployeeAccount,
  findSavedAccount,
  getActivePasswordHash,
  hashPassword,
  listAllAccountsForAdmin,
  normalizeUsername,
  recordLoginTimestamp,
  resetAccountPassword,
  setAccountActiveStatus,
  setInitialPasswordHash,
  updateAccountPasswordHash,
  verifyPasswordHash,
  type AccountRole,
} from './server/authAccounts.ts';
import {
  loadCustomerSyncState,
  saveCustomerSyncState,
  type PersistedSyncState,
} from './server/customerSyncState.ts';
import { CANONICAL_CUSTOMER_COLUMNS, type CustomerRecord } from './src/types/customer.ts';
import {
  cleanTextField,
  computeMetabaseMerge,
  getCustomerIdentityKey,
  MISSING_EXPORT_STATUS,
} from './src/utils/metabaseSync.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' ||
  (Boolean(process.env.K_SERVICE) && process.env.NODE_ENV !== 'development');

// Google Apps Script endpoint milik Branch Lampung Selatan Kalianda
const CUSTOMER_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbxx2V5MzkTUrtFY4cbLfyjE51cdZoahXEodZzg7H30qwxFgIABfNiI2DZ8A1fSNLpkhZQ/exec';

// Signing key untuk session token (ambil dari env atau buat random 32-byte fallback di memori)
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam

interface SessionPayload {
  username: string;
  displayName: string;
  role: AccountRole;
  salesCode?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

function signSessionToken(payload: SessionPayload): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_KEY)
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;

    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }

    const account = findSavedAccount(decoded.username);
    if (!account || !account.active) {
      return null;
    }

    return {
      username: account.username,
      displayName: account.displayName,
      role: account.role,
      salesCode: account.salesCode,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak valid atau belum login.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi telah berakhir atau akun dinonaktifkan.' });
    return;
  }

  req.user = payload;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus Admin.' });
    return;
  }
  next();
}

function requireAdminOrNetop(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'netop')) {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus Admin atau Netop.' });
    return;
  }
  next();
}

// Cache data pelanggan di memori selama 3 menit agar responsif dan hemat kuota Apps Script
let cachedCustomers: CustomerRecord[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 3 * 60 * 1000;

class AppsScriptWriteError extends Error {
  needsAppsScriptSetup: boolean;
  statusCode: number;

  constructor(message: string, needsAppsScriptSetup = false, statusCode = 502) {
    super(message);
    this.name = 'AppsScriptWriteError';
    this.needsAppsScriptSetup = needsAppsScriptSetup;
    this.statusCode = statusCode;
  }
}

function applySyncStateOverlay(
  rows: CustomerRecord[],
  syncState: PersistedSyncState
): CustomerRecord[] {
  if (!syncState.missingKeys.length) return rows;
  const missingSet = new Set(syncState.missingKeys);
  return rows.map((row) => {
    const existingSyncStatus = cleanTextField(row.SYNC_STATUS);
    if (existingSyncStatus) return row;
    const key = getCustomerIdentityKey(row);
    if (key && missingSet.has(key)) {
      return {
        ...row,
        SYNC_STATUS: MISSING_EXPORT_STATUS,
      };
    }
    return row;
  });
}

async function fetchCustomersFromSheet(
  forceRefresh = false
): Promise<{ data: CustomerRecord[]; cached: boolean; fetchedAt: string; syncMeta: PersistedSyncState }> {
  const now = Date.now();
  const syncMeta = loadCustomerSyncState();

  if (!forceRefresh && cachedCustomers && now - cacheTimestamp < CACHE_TTL_MS) {
    return {
      data: applySyncStateOverlay(cachedCustomers, syncMeta),
      cached: true,
      fetchedAt: new Date(cacheTimestamp).toISOString(),
      syncMeta,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  let response: globalThis.Response;
  try {
    response = await fetch(CUSTOMER_WEB_APP_URL, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new AppsScriptWriteError(
      `Gagal mengambil data dari Google Apps Script (Status ${response.status}).`,
      false,
      502
    );
  }

  const rawText = await response.text();
  let rawResult: unknown;
  try {
    rawResult = JSON.parse(rawText);
  } catch {
    throw new AppsScriptWriteError(
      'Respon Google Apps Script saat membaca data bukan JSON valid. Pastikan Web App di-deploy dengan akses "Anyone".',
      true,
      502
    );
  }

  const rawArray = Array.isArray(rawResult)
    ? rawResult
    : rawResult &&
        typeof rawResult === 'object' &&
        Array.isArray((rawResult as { data?: unknown }).data)
      ? (rawResult as { data: unknown[] }).data
      : null;

  if (!rawArray) {
    throw new AppsScriptWriteError(
      'Format data dari Google Apps Script tidak sesuai (bukan array JSON).',
      false,
      502
    );
  }

  const normalized: CustomerRecord[] = rawArray.map((item) => {
    if (!item || typeof item !== 'object') return {};
    const record: CustomerRecord = {};
    for (const [key, value] of Object.entries(item as Record<string, unknown>)) {
      if (value === null || value === undefined) {
        record[key] = '';
      } else {
        record[key] = cleanTextField(value, true);
      }
    }
    return record;
  });

  cachedCustomers = normalized;
  cacheTimestamp = Date.now();

  return {
    data: applySyncStateOverlay(normalized, syncMeta),
    cached: false,
    fetchedAt: new Date(cacheTimestamp).toISOString(),
    syncMeta,
  };
}

async function postToAppsScript(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  let response: globalThis.Response;
  try {
    response = await fetch(CUSTOMER_WEB_APP_URL, {
      method: 'POST',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppsScriptWriteError(
        'Permintaan simpan ke Google Sheet melebihi batas waktu (timeout). Coba lagi atau periksa koneksi Apps Script.',
        false,
        504
      );
    }
    throw new AppsScriptWriteError(
      'Gagal menghubungi endpoint Google Apps Script untuk menyimpan data.',
      false,
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawText = await response.text();
  const trimmed = rawText.trim();

  if (
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<HTML') ||
    trimmed.includes('Script function not found: doPost')
  ) {
    const missingDoPost = trimmed.includes('Script function not found: doPost');
    throw new AppsScriptWriteError(
      missingDoPost
        ? 'Google Apps Script Anda belum memiliki fungsi doPost() untuk menerima penyimpanan data dari aplikasi.'
        : `Google Apps Script mengembalikan halaman HTML (Status ${response.status}) saat mencoba menulis ke Sheet. Pastikan fungsi doPost() sudah ditambahkan dan di-deploy sebagai versi baru dengan akses "Anyone".`,
      true,
      502
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    throw new AppsScriptWriteError(
      `Respon Google Apps Script tidak dapat diproses (Status ${response.status}). Pastikan fungsi doPost() mengembalikan JSON valid.`,
      true,
      502
    );
  }

  if (!response.ok || parsed.ok === false) {
    const errMsg =
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : `Gagal menyimpan perubahan ke Google Sheet (Status ${response.status}).`;
    throw new AppsScriptWriteError(errMsg, false, response.ok ? 422 : 502);
  }

  return parsed;
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Cek status akun (apakah terdaftar, aktif, dan apakah butuh aktivasi password awal)
  app.post('/api/auth/check-account', (req: Request, res: Response) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const account = findSavedAccount(rawUsername);

    if (!account) {
      res.status(403).json({
        allowed: false,
        error:
          'Email atau akun tidak terdaftar. Hubungi Admin branch untuk mendaftarkan email Anda.',
      });
      return;
    }

    if (!account.active) {
      res.status(403).json({
        allowed: false,
        error: 'Akun Anda sedang dinonaktifkan oleh Admin branch.',
      });
      return;
    }

    const envPasscode = (process.env.BRANCH_ACCESS_PASSCODE || '').trim();
    const existingHash = getActivePasswordHash(account);
    const needsActivation = !envPasscode && !existingHash;

    res.json({
      allowed: true,
      displayName: account.displayName,
      role: account.role,
      needsActivation,
    });
  });

  // Aktivasi password pertama kali oleh karyawan sendiri (atau setelah di-reset oleh Admin)
  app.post('/api/auth/activate', (req: Request, res: Response) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const account = findSavedAccount(rawUsername);
    if (!account) {
      res.status(403).json({
        error: 'Akun tidak terdaftar. Akses ditolak.',
      });
      return;
    }

    if (!account.active) {
      res.status(403).json({
        error: 'Akun Anda sedang dinonaktifkan oleh Admin branch.',
      });
      return;
    }

    const envPasscode = (process.env.BRANCH_ACCESS_PASSCODE || '').trim();
    if (envPasscode || getActivePasswordHash(account)) {
      res.status(409).json({
        error: 'Akun ini sudah memiliki password aktif. Silakan langsung login.',
      });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password harus terdiri dari 6 hingga 128 karakter.',
      });
      return;
    }

    const hashed = hashPassword(password);
    const saved = setInitialPasswordHash(account.username, hashed);
    if (!saved) {
      res.status(409).json({
        error: 'Akun sudah diaktivasi sebelumnya. Silakan langsung login.',
      });
      return;
    }

    const payload: SessionPayload = {
      username: normalizeUsername(account.username),
      displayName: account.displayName,
      role: account.role,
      salesCode: account.salesCode,
      exp: Date.now() + SESSION_TTL_MS,
    };

    const token = signSessionToken(payload);
    res.json({
      token,
      user: payload,
    });
  });

  // Login karyawan / admin
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const account = findSavedAccount(rawUsername);
    if (!account) {
      res.status(403).json({
        error:
          'Email atau akun tidak terdaftar. Hanya akun terdaftar yang dapat masuk.',
      });
      return;
    }

    if (!account.active) {
      res.status(403).json({
        error: 'Akun Anda sedang dinonaktifkan oleh Admin branch.',
      });
      return;
    }

    const envPasscode = (process.env.BRANCH_ACCESS_PASSCODE || '').trim();
    const storedHash = getActivePasswordHash(account);

    if (!envPasscode && !storedHash) {
      res.status(428).json({
        needsActivation: true,
        displayName: account.displayName,
        error: 'Akun belum memiliki password. Silakan buat password Anda sendiri.',
      });
      return;
    }

    let valid = false;
    if (storedHash && verifyPasswordHash(password, storedHash)) {
      valid = true;
    } else if (!storedHash && envPasscode) {
      const providedBuf = Buffer.from(password, 'utf8');
      const envBuf = Buffer.from(envPasscode, 'utf8');
      if (providedBuf.length === envBuf.length && crypto.timingSafeEqual(providedBuf, envBuf)) {
        valid = true;
      }
    }

    if (!valid) {
      res.status(401).json({
        error: 'Password salah. Periksa kembali password Anda.',
      });
      return;
    }

    recordLoginTimestamp(account.username);

    const payload: SessionPayload = {
      username: normalizeUsername(account.username),
      displayName: account.displayName,
      role: account.role,
      salesCode: account.salesCode,
      exp: Date.now() + SESSION_TTL_MS,
    };

    const token = signSessionToken(payload);
    res.json({
      token,
      user: payload,
    });
  });

  // Verifikasi token sesi aktif
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // Ganti password sendiri oleh pengguna yang sedang login
  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!req.user) {
      res.status(401).json({ error: 'Sesi tidak valid.' });
      return;
    }

    const account = findSavedAccount(req.user.username);
    if (!account || !account.active) {
      res.status(403).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        error: 'Password baru harus terdiri dari 6 hingga 128 karakter.',
      });
      return;
    }

    const storedHash = getActivePasswordHash(account);
    const envPasscode = (process.env.BRANCH_ACCESS_PASSCODE || '').trim();

    let currentValid = false;
    if (storedHash && verifyPasswordHash(currentPassword, storedHash)) {
      currentValid = true;
    } else if (!storedHash && envPasscode) {
      const providedBuf = Buffer.from(currentPassword, 'utf8');
      const envBuf = Buffer.from(envPasscode, 'utf8');
      if (providedBuf.length === envBuf.length && crypto.timingSafeEqual(providedBuf, envBuf)) {
        currentValid = true;
      }
    }

    if (!currentValid) {
      res.status(401).json({ error: 'Password saat ini tidak sesuai.' });
      return;
    }

    const newHash = hashPassword(newPassword);
    const updated = updateAccountPasswordHash(account.username, newHash);
    if (!updated) {
      res.status(500).json({ error: 'Gagal menyimpan password baru.' });
      return;
    }

    res.json({ ok: true, message: 'Password berhasil diperbarui.' });
  });

  // --- ADMIN & NETOP: CEK / KELOLA AKUN KARYAWAN ---
  app.get(
    '/api/admin/accounts',
    requireAuth,
    requireAdminOrNetop,
    (_req: AuthenticatedRequest, res: Response) => {
      res.json({ accounts: listAllAccountsForAdmin() });
    }
  );

  app.post(
    '/api/admin/accounts',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const displayName =
        typeof req.body?.displayName === 'string' ? req.body.displayName : '';
      const rawRole = typeof req.body?.role === 'string' ? req.body.role : 'sales';
      const role: AccountRole =
        rawRole === 'admin' ? 'admin' : rawRole === 'netop' ? 'netop' : 'sales';
      const salesCode =
        typeof req.body?.salesCode === 'string' ? req.body.salesCode : undefined;
      const initialPassword =
        typeof req.body?.initialPassword === 'string'
          ? req.body.initialPassword
          : undefined;

      const result = createEmployeeAccount({
        email,
        displayName,
        role,
        salesCode,
        initialPassword,
      });
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      res.status(201).json({ account: result.account });
    }
  );

  app.patch(
    '/api/admin/accounts/:username/status',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const targetUsername = normalizeUsername(req.params.username || '');
      const active = Boolean(req.body?.active);

      if (req.user && normalizeUsername(req.user.username) === targetUsername && !active) {
        res.status(400).json({
          error: 'Anda tidak dapat menonaktifkan akun yang sedang Anda gunakan.',
        });
        return;
      }

      const result = setAccountActiveStatus(targetUsername, active);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({ ok: true, accounts: listAllAccountsForAdmin() });
    }
  );

  app.post(
    '/api/admin/accounts/:username/reset-password',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const targetUsername = normalizeUsername(req.params.username || '');
      const result = resetAccountPassword(targetUsername);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({
        ok: true,
        message: 'Password direset. Karyawan dapat membuat password baru saat login berikutnya.',
        accounts: listAllAccountsForAdmin(),
      });
    }
  );

  app.delete(
    '/api/admin/accounts/:username',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const targetUsername = normalizeUsername(req.params.username || '');
      if (req.user && normalizeUsername(req.user.username) === targetUsername) {
        res.status(400).json({
          error: 'Anda tidak dapat menghapus akun yang sedang Anda gunakan.',
        });
        return;
      }

      const result = deleteEmployeeAccount(targetUsername);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      res.json({ ok: true, accounts: listAllAccountsForAdmin() });
    }
  );

  // Proxy data customer Biznet dari Google Apps Script (dilindungi autentikasi)
  app.get('/api/customers', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await fetchCustomersFromSheet(forceRefresh);
      res.json(result);
    } catch (error) {
      console.error('Error mengambil data dari Google Apps Script:', error);
      const status = error instanceof AppsScriptWriteError ? error.statusCode : 502;
      const message =
        error instanceof Error && error.name === 'AbortError'
          ? 'Permintaan ke Google Apps Script melebihi batas waktu (timeout).'
          : error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat menghubungi server Google Apps Script.';
      res.status(status).json({ error: message });
    }
  });

  // Update satu data customer (khusus Admin) langsung ke Google Sheet
  app.post('/api/customers/update', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const rawKey = req.body?.key;
    const rawUpdates = req.body?.updates;

    if (!rawKey || typeof rawKey !== 'object' || !rawUpdates || typeof rawUpdates !== 'object') {
      res.status(400).json({ error: 'Payload update customer tidak lengkap.' });
      return;
    }

    const key = {
      BUSINESSPARTNERID: cleanTextField((rawKey as Record<string, unknown>).BUSINESSPARTNERID),
      CONTRACTACCOUNT: cleanTextField((rawKey as Record<string, unknown>).CONTRACTACCOUNT),
      CONTRACTNUMBER: cleanTextField((rawKey as Record<string, unknown>).CONTRACTNUMBER),
    };

    if (!key.BUSINESSPARTNERID && !key.CONTRACTACCOUNT && !key.CONTRACTNUMBER) {
      res.status(400).json({
        error: 'Identitas customer (BUSINESSPARTNERID / CONTRACTACCOUNT) wajib ada untuk menyimpan ke Google Sheet.',
      });
      return;
    }

    const allowedFields = new Set<string>([...CANONICAL_CUSTOMER_COLUMNS, 'SYNC_STATUS']);
    const updates: Record<string, string> = {};

    for (const [field, val] of Object.entries(rawUpdates as Record<string, unknown>)) {
      if (!allowedFields.has(field)) continue;
      // Jangan ubah composite key identitas secara tidak sengaja
      if (
        field === 'BUSINESSPARTNERID' ||
        field === 'CONTRACTACCOUNT' ||
        field === 'CONTRACTNUMBER'
      ) {
        continue;
      }
      updates[field] = cleanTextField(val, false);
    }

    if (updates.BP_EMAIL && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.BP_EMAIL)) {
      res.status(400).json({
        error: 'Format email BP_EMAIL tidak valid. Contoh: nama@domain.com',
      });
      return;
    }

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: 'Tidak ada perubahan kolom yang dikirim.' });
      return;
    }

    try {
      await postToAppsScript({
        action: 'update_customer',
        sheetName: 'Data Customer',
        key,
        updates,
        updatedBy: req.user?.username || 'system',
      });

      cachedCustomers = null;
      cacheTimestamp = 0;

      const refreshed = await fetchCustomersFromSheet(true);
      res.json({
        ok: true,
        message: 'Data customer berhasil disimpan ke Google Sheet.',
        ...refreshed,
      });
    } catch (error) {
      console.error('Error menyimpan update customer ke Google Sheet:', error);
      const status = error instanceof AppsScriptWriteError ? error.statusCode : 502;
      const needsAppsScriptSetup =
        error instanceof AppsScriptWriteError ? error.needsAppsScriptSetup : false;
      res.status(status).json({
        error:
          error instanceof Error
            ? error.message
            : 'Gagal menyimpan perubahan data customer ke Google Sheet.',
        needsAppsScriptSetup,
      });
    }
  });

  // Sinkronisasi batch Metabase (khusus Admin)
  app.post('/api/customers/sync', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const rawRows = req.body?.rows;
    const rawHeaders = req.body?.importedHeaders;
    const markMissingAsNotInExport = Boolean(req.body?.markMissingAsNotInExport);

    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      res.status(400).json({ error: 'Data import Metabase kosong atau tidak valid.' });
      return;
    }

    const importedHeaders = Array.isArray(rawHeaders)
      ? rawHeaders.filter((h): h is string => typeof h === 'string')
      : undefined;

    try {
      const current = await fetchCustomersFromSheet(true);
      const syncTimestamp = new Date().toISOString();
      const mergeResult = computeMetabaseMerge(
        current.data,
        rawRows as CustomerRecord[],
        {
          markMissingAsNotInExport,
          importedHeaders,
          syncTimestamp,
        }
      );

      // Siapkan payload per item untuk Apps Script secara chunked agar tidak melebihi timeout
      const updatePayloads = mergeResult.updatedItems.map((item) => {
        const fields: Record<string, string> = {};
        for (const fieldName of item.changedFields) {
          fields[fieldName] = cleanTextField(item.merged[fieldName], false);
        }
        return {
          key: {
            BUSINESSPARTNERID: cleanTextField(item.existing.BUSINESSPARTNERID),
            CONTRACTACCOUNT: cleanTextField(item.existing.CONTRACTACCOUNT),
            CONTRACTNUMBER: cleanTextField(item.existing.CONTRACTNUMBER),
          },
          fields,
        };
      });

      const insertPayloads = mergeResult.newItems.map((item) => {
        const cleanRow: Record<string, string> = {};
        for (const col of CANONICAL_CUSTOMER_COLUMNS) {
          cleanRow[col] = cleanTextField(item.record[col], false);
        }
        cleanRow.SYNC_STATUS = '';
        return cleanRow;
      });

      const missingKeyPayloads = markMissingAsNotInExport
        ? mergeResult.missingItems.map((row) => ({
            BUSINESSPARTNERID: cleanTextField(row.BUSINESSPARTNERID),
            CONTRACTACCOUNT: cleanTextField(row.CONTRACTACCOUNT),
            CONTRACTNUMBER: cleanTextField(row.CONTRACTNUMBER),
          }))
        : [];

      const BATCH_SIZE = 250;
      const maxLen = Math.max(
        updatePayloads.length,
        insertPayloads.length,
        missingKeyPayloads.length
      );

      if (maxLen > 0) {
        for (let offset = 0; offset < maxLen; offset += BATCH_SIZE) {
          const updateChunk = updatePayloads.slice(offset, offset + BATCH_SIZE);
          const insertChunk = insertPayloads.slice(offset, offset + BATCH_SIZE);
          const missingChunk = missingKeyPayloads.slice(offset, offset + BATCH_SIZE);

          await postToAppsScript({
            action: 'upsert_customers',
            sheetName: 'Data Customer',
            updates: updateChunk,
            inserts: insertChunk,
            markMissingKeys: missingChunk,
            updatedBy: req.user?.username || 'system',
            syncTimestamp,
          });
        }
      }

      const nextSyncState: PersistedSyncState = {
        lastSyncAt: syncTimestamp,
        lastSyncBy: req.user?.username || 'system',
        missingKeys: markMissingAsNotInExport ? mergeResult.missingKeys : [],
        lastSummary: {
          totalExisting: mergeResult.summary.totalExisting,
          totalIncoming: mergeResult.summary.totalIncoming,
          updatedCount: mergeResult.summary.updatedCount,
          unchangedCount: mergeResult.summary.unchangedCount,
          newCount: mergeResult.summary.newCount,
          missingFromExportCount: mergeResult.summary.missingFromExportCount,
          emptyPhoneAfterCount: mergeResult.summary.emptyPhoneAfterCount,
          emptyEmailAfterCount: mergeResult.summary.emptyEmailAfterCount,
          emptyContactAfterCount: mergeResult.summary.emptyContactAfterCount,
        },
      };
      saveCustomerSyncState(nextSyncState);

      cachedCustomers = null;
      cacheTimestamp = 0;
      const refreshed = await fetchCustomersFromSheet(true);

      res.json({
        ok: true,
        summary: mergeResult.summary,
        ...refreshed,
      });
    } catch (error) {
      console.error('Error sinkronisasi Metabase ke Google Sheet:', error);
      const status = error instanceof AppsScriptWriteError ? error.statusCode : 502;
      const needsAppsScriptSetup =
        error instanceof AppsScriptWriteError ? error.needsAppsScriptSetup : false;
      res.status(status).json({
        error:
          error instanceof Error
            ? error.message
            : 'Gagal melakukan sinkronisasi data Metabase ke Google Sheet.',
        needsAppsScriptSetup,
      });
    }
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer();
