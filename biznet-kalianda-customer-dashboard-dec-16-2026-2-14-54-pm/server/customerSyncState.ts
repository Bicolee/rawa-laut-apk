import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const SYNC_STATE_PATH = path.resolve(DATA_DIR, 'sync-state.json');

export interface SyncSummaryMeta {
  totalExisting: number;
  totalIncoming: number;
  updatedCount: number;
  unchangedCount: number;
  newCount: number;
  missingFromExportCount: number;
  emptyPhoneAfterCount: number;
  emptyEmailAfterCount: number;
  emptyContactAfterCount: number;
}

export interface PersistedSyncState {
  lastSyncAt: string | null;
  lastSyncBy: string | null;
  missingKeys: string[];
  lastSummary: SyncSummaryMeta | null;
}

const DEFAULT_STATE: PersistedSyncState = {
  lastSyncAt: null,
  lastSyncBy: null,
  missingKeys: [],
  lastSummary: null,
};

export function loadCustomerSyncState(): PersistedSyncState {
  try {
    if (!fs.existsSync(SYNC_STATE_PATH)) {
      return { ...DEFAULT_STATE };
    }
    const raw = fs.readFileSync(SYNC_STATE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedSyncState>;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_STATE };
    }
    return {
      lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      lastSyncBy: typeof parsed.lastSyncBy === 'string' ? parsed.lastSyncBy : null,
      missingKeys: Array.isArray(parsed.missingKeys)
        ? parsed.missingKeys.filter((k): k is string => typeof k === 'string')
        : [],
      lastSummary:
        parsed.lastSummary && typeof parsed.lastSummary === 'object'
          ? parsed.lastSummary
          : null,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveCustomerSyncState(nextState: PersistedSyncState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(SYNC_STATE_PATH, JSON.stringify(nextState, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}
