import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type AccountRole = 'admin' | 'sales' | 'netop';

export interface SavedAccount {
  /** Email karyawan atau username yang diizinkan untuk login (case-insensitive) */
  username: string;
  /** Nama tampilan pengguna di dashboard */
  displayName: string;
  /** Peran akun: 'admin', 'sales', atau 'netop' */
  role: AccountRole;
  /** Kode sales opsional untuk akun sales */
  salesCode?: string;
  /**
   * Hash password format "salt:hashHex" (dibuat dengan scrypt).
   * Kosongkan ("") agar karyawan mengatur passwordnya sendiri saat login pertama kali.
   */
  passwordHash?: string;
}

export interface PersistedAccountMeta {
  username: string;
  displayName: string;
  role: AccountRole;
  salesCode?: string;
  passwordHash?: string;
  active: boolean;
  passwordUpdatedAt?: string | null;
  lastLoginAt?: string | null;
  source: 'script' | 'admin';
}

export interface PublicAccountInfo {
  username: string;
  displayName: string;
  role: AccountRole;
  salesCode?: string;
  activated: boolean;
  active: boolean;
  passwordUpdatedAt: string | null;
  lastLoginAt: string | null;
  source: 'script' | 'admin';
}

/**
 * DAFTAR AKUN BAWAAN YANG TERSIMPAN DI SCRIPT
 * Di luar daftar ini (dan akun karyawan yang ditambahkan Admin), login otomatis ditolak.
 */
export const SAVED_ACCOUNTS: SavedAccount[] = [
  {
    username: 'admin',
    displayName: 'Admin Branch Kalianda',
    role: 'admin',
    passwordHash: '',
  },
  {
    username: 'bimapratamasaputro99@gmail.com',
    displayName: 'Bima Pratama',
    role: 'admin',
    passwordHash: '',
  },
  {
    username: '200602',
    displayName: 'Riski Aprianto',
    role: 'sales',
    salesCode: '200602',
    passwordHash: '',
  },
  {
    username: '200603',
    displayName: 'Habibi',
    role: 'sales',
    salesCode: '200603',
    passwordHash: '',
  },
  {
    username: '200604',
    displayName: 'Ananda Ilham Hakiki',
    role: 'sales',
    salesCode: '200604',
    passwordHash: '',
  },
  {
    username: '200644',
    displayName: 'Riski Aprianto (200644)',
    role: 'sales',
    salesCode: '200644',
    passwordHash: '',
  },
  {
    username: '200642',
    displayName: 'Habibi (200642)',
    role: 'sales',
    salesCode: '200642',
    passwordHash: '',
  },
  {
    username: 'netop',
    displayName: 'Netop',
    role: 'netop',
    passwordHash:
      'b46c988d1da9ed120e80131329694c22:2fcd73d8cdb5fbebb151aaafd5e0208453aa7129ccdf9ee00586043857eb2d85f2455522aa1b9f1a4614c34db586ce288a5d8b2d0c9d1e2e51f3c0b706cb8306',
  },
];

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'accounts.json');

interface AccountStoreFile {
  accounts: Record<string, PersistedAccountMeta>;
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  try {
    const expectedBuffer = Buffer.from(hashHex, 'hex');
    const derivedBuffer = crypto.scryptSync(password, salt, 64);
    if (expectedBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
  } catch {
    return false;
  }
}

function loadStore(): AccountStoreFile {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { accounts: {} };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as AccountStoreFile;
    if (!parsed || typeof parsed.accounts !== 'object' || parsed.accounts === null) {
      return { accounts: {} };
    }
    return parsed;
  } catch {
    return { accounts: {} };
  }
}

function saveStore(store: AccountStoreFile): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function getMergedAccountsMap(): Map<string, PersistedAccountMeta> {
  const store = loadStore();
  const map = new Map<string, PersistedAccountMeta>();

  // 1. Muat akun bawaan dari script
  for (const acc of SAVED_ACCOUNTS) {
    const key = normalizeUsername(acc.username);
    const savedOverride = store.accounts[key];
    map.set(key, {
      username: key,
      displayName: savedOverride?.displayName || acc.displayName,
      role: savedOverride?.role || acc.role,
      salesCode: savedOverride?.salesCode ?? acc.salesCode,
      passwordHash:
        savedOverride?.passwordHash !== undefined
          ? savedOverride.passwordHash
          : acc.passwordHash || '',
      active: savedOverride?.active !== undefined ? savedOverride.active : true,
      passwordUpdatedAt: savedOverride?.passwordUpdatedAt ?? null,
      lastLoginAt: savedOverride?.lastLoginAt ?? null,
      source: 'script',
    });
  }

  // 2. Muat akun tambahan yang didaftarkan Admin lewat dashboard
  for (const [key, meta] of Object.entries(store.accounts)) {
    if (!map.has(key) && meta.source === 'admin') {
      map.set(key, {
        ...meta,
        username: key,
        active: meta.active !== false,
        passwordUpdatedAt: meta.passwordUpdatedAt ?? null,
        lastLoginAt: meta.lastLoginAt ?? null,
        source: 'admin',
      });
    }
  }

  return map;
}

export function findSavedAccount(username: string): PersistedAccountMeta | undefined {
  const key = normalizeUsername(username);
  if (!key) return undefined;
  return getMergedAccountsMap().get(key);
}

export function getActivePasswordHash(account: PersistedAccountMeta): string | null {
  if (account.passwordHash && account.passwordHash.trim() !== '') {
    return account.passwordHash.trim();
  }
  return null;
}

export function setInitialPasswordHash(username: string, hash: string): boolean {
  const key = normalizeUsername(username);
  const existing = findSavedAccount(key);
  if (!existing || !existing.active) return false;
  if (getActivePasswordHash(existing)) return false;

  const store = loadStore();
  const now = new Date().toISOString();
  store.accounts[key] = {
    ...existing,
    passwordHash: hash,
    passwordUpdatedAt: now,
    lastLoginAt: now,
  };
  saveStore(store);
  return true;
}

export function updateAccountPasswordHash(username: string, newHash: string): boolean {
  const key = normalizeUsername(username);
  const existing = findSavedAccount(key);
  if (!existing || !existing.active) return false;

  const store = loadStore();
  store.accounts[key] = {
    ...existing,
    passwordHash: newHash,
    passwordUpdatedAt: new Date().toISOString(),
  };
  saveStore(store);
  return true;
}

export function recordLoginTimestamp(username: string): void {
  const key = normalizeUsername(username);
  const existing = findSavedAccount(key);
  if (!existing) return;

  const store = loadStore();
  store.accounts[key] = {
    ...existing,
    lastLoginAt: new Date().toISOString(),
  };
  saveStore(store);
}

export function listAllAccountsForAdmin(): PublicAccountInfo[] {
  const merged = getMergedAccountsMap();
  return Array.from(merged.values()).map((acc) => ({
    username: acc.username,
    displayName: acc.displayName,
    role: acc.role,
    salesCode: acc.salesCode,
    activated: Boolean(getActivePasswordHash(acc)),
    active: acc.active,
    passwordUpdatedAt: acc.passwordUpdatedAt ?? null,
    lastLoginAt: acc.lastLoginAt ?? null,
    source: acc.source,
  }));
}

export function createEmployeeAccount(input: {
  email: string;
  displayName: string;
  role: AccountRole;
  salesCode?: string;
  initialPassword?: string;
}): { ok: true; account: PublicAccountInfo } | { ok: false; error: string } {
  const key = normalizeUsername(input.email);
  const identifierRegex = /^[a-z0-9._@-]{3,64}$/;
  if (!identifierRegex.test(key)) {
    return {
      ok: false,
      error: 'Format email atau username minimal 3 karakter tanpa spasi.',
    };
  }

  const displayName = input.displayName.trim();
  if (displayName.length < 2) {
    return { ok: false, error: 'Nama karyawan minimal 2 karakter.' };
  }

  if (findSavedAccount(key)) {
    return { ok: false, error: 'Email atau username ini sudah terdaftar.' };
  }

  const rawInitialPassword =
    typeof input.initialPassword === 'string' ? input.initialPassword : '';
  if (
    rawInitialPassword.length > 0 &&
    (rawInitialPassword.length < 6 || rawInitialPassword.length > 128)
  ) {
    return {
      ok: false,
      error: 'Password awal harus terdiri dari 6 hingga 128 karakter.',
    };
  }

  const now = new Date().toISOString();
  const passwordHash = rawInitialPassword ? hashPassword(rawInitialPassword) : '';
  const salesCode = input.salesCode?.trim() || undefined;
  const store = loadStore();
  const meta: PersistedAccountMeta = {
    username: key,
    displayName,
    role: input.role,
    salesCode,
    passwordHash,
    active: true,
    passwordUpdatedAt: passwordHash ? now : null,
    lastLoginAt: null,
    source: 'admin',
  };

  store.accounts[key] = meta;
  saveStore(store);

  return {
    ok: true,
    account: {
      username: meta.username,
      displayName: meta.displayName,
      role: meta.role,
      salesCode: meta.salesCode,
      activated: Boolean(passwordHash),
      active: true,
      passwordUpdatedAt: meta.passwordUpdatedAt ?? null,
      lastLoginAt: null,
      source: 'admin',
    },
  };
}

export function setAccountActiveStatus(
  username: string,
  active: boolean
): { ok: true } | { ok: false; error: string } {
  const key = normalizeUsername(username);
  const existing = findSavedAccount(key);
  if (!existing) {
    return { ok: false, error: 'Akun tidak ditemukan.' };
  }

  const store = loadStore();
  store.accounts[key] = {
    ...existing,
    active,
  };
  saveStore(store);
  return { ok: true };
}

export function resetAccountPassword(
  username: string
): { ok: true } | { ok: false; error: string } {
  const key = normalizeUsername(username);
  const existing = findSavedAccount(key);
  if (!existing) {
    return { ok: false, error: 'Akun tidak ditemukan.' };
  }

  const store = loadStore();
  store.accounts[key] = {
    ...existing,
    passwordHash: '',
    passwordUpdatedAt: null,
  };
  saveStore(store);
  return { ok: true };
}

export function deleteEmployeeAccount(
  username: string
): { ok: true } | { ok: false; error: string } {
  const key = normalizeUsername(username);
  const existing = findSavedAccount(key);
  if (!existing) {
    return { ok: false, error: 'Akun tidak ditemukan.' };
  }
  if (existing.source === 'script') {
    return {
      ok: false,
      error:
        'Akun bawaan dari script tidak dapat dihapus dari UI (gunakan tombol Nonaktifkan atau hapus dari server/authAccounts.ts).',
    };
  }

  const store = loadStore();
  delete store.accounts[key];
  saveStore(store);
  return { ok: true };
}
