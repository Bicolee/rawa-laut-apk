import { CANONICAL_CUSTOMER_COLUMNS, type CustomerRecord } from '../types/customer.ts';

export const STRING_PROTECTED_FIELDS = new Set<string>([
  'BUSINESSPARTNERID',
  'CONTRACTACCOUNT',
  'CONTRACTNUMBER',
  'BP_PHONE',
  'BILLING_PHONE',
  'SALESCODE',
  'BUNDLE_ID',
  'ADDRESSID',
  'ADDRESSID_INST',
  'TOTAL_TICKET',
]);

export const PROTECTED_CONTACT_FIELDS = new Set<string>([
  'BP_EMAIL',
  'BP_PHONE',
  'BILLING_EMAIL',
  'BILLING_PHONE',
]);

export const MISSING_EXPORT_STATUS = 'TIDAK_ADA_DI_EXPORT';

const HEADER_ALIASES: Record<string, string> = {
  BUSINESSPARTNERID: 'BUSINESSPARTNERID',
  BUSINESS_PARTNER_ID: 'BUSINESSPARTNERID',
  BP_ID: 'BUSINESSPARTNERID',
  BPID: 'BUSINESSPARTNERID',
  BP_FULLNAME: 'BP_FULLNAME',
  FULLNAME: 'BP_FULLNAME',
  CUSTOMER_NAME: 'BP_FULLNAME',
  NAMA_PELANGGAN: 'BP_FULLNAME',
  NAMA: 'BP_FULLNAME',
  BP_EMAIL: 'BP_EMAIL',
  EMAIL: 'BP_EMAIL',
  BP_PHONE: 'BP_PHONE',
  PHONE: 'BP_PHONE',
  NO_HP: 'BP_PHONE',
  NO_TELEPON: 'BP_PHONE',
  NOMOR_HP: 'BP_PHONE',
  CONTRACTACCOUNT: 'CONTRACTACCOUNT',
  CONTRACT_ACCOUNT: 'CONTRACTACCOUNT',
  BILLING_ID: 'CONTRACTACCOUNT',
  BILLINGID: 'CONTRACTACCOUNT',
  BILLING_NAME: 'BILLING_NAME',
  BILLING_EMAIL: 'BILLING_EMAIL',
  BILLING_PHONE: 'BILLING_PHONE',
  CONTRACTNUMBER: 'CONTRACTNUMBER',
  CONTRACT_NUMBER: 'CONTRACTNUMBER',
  NO_KONTRAK: 'CONTRACTNUMBER',
  SERVICE_TYPE: 'SERVICE_TYPE',
  SALESCODE: 'SALESCODE',
  SALES_CODE: 'SALESCODE',
  BRANCH_FROM_SALESCODE: 'BRANCH_FROM_SALESCODE',
  RO_FROM_SALESCODE: 'RO_FROM_SALESCODE',
  SM_FROM_SALESCODE: 'SM_FROM_SALESCODE',
  BUNDLE_LOB: 'BUNDLE_LOB',
  BUNDLE_ID: 'BUNDLE_ID',
  BUNDLE_NAME: 'BUNDLE_NAME',
  PAKET: 'BUNDLE_NAME',
  MODEM_STATUS: 'MODEM_STATUS',
  PROMO_CODE: 'PROMO_CODE',
  CONTRACTSTARTDATE: 'CONTRACTSTARTDATE',
  CONTRACT_START_DATE: 'CONTRACTSTARTDATE',
  MULAI_KONTRAK: 'CONTRACTSTARTDATE',
  EXPIREDDATE: 'EXPIREDDATE',
  EXPIREDATE: 'EXPIREDDATE',
  EXPIRED_DATE: 'EXPIREDDATE',
  EXPIRE_DATE: 'EXPIREDDATE',
  STATUS: 'STATUS',
  TERMDATE: 'TERMDATE',
  TERM_DATE: 'TERMDATE',
  ADDRESSID: 'ADDRESSID',
  ADDRESSTYPE: 'ADDRESSTYPE',
  ADDRESSID_INST: 'ADDRESSID_INST',
  SUBDISTRICT_INST: 'SUBDISTRICT_INST',
  KECAMATAN: 'SUBDISTRICT_INST',
  DISTRICT_INST: 'DISTRICT_INST',
  CITY_INST: 'CITY_INST',
  STATE_INST: 'STATE_INST',
  INSTALLATION_ADDRESS1: 'INSTALLATION_ADDRESS1',
  INSTALLATION_ADDRESS2: 'INSTALLATION_ADDRESS2',
  INSTALLATION_ADDRESS3: 'INSTALLATION_ADDRESS3',
  INSTALLATION_ADDRESS4: 'INSTALLATION_ADDRESS4',
  MATERIAL_NAME: 'MATERIAL_NAME',
  MATERIAL_DESCRIPTION: 'MATERIAL_DESCRIPTION',
  TOTAL_TICKET: 'TOTAL_TICKET',
  MODEM_TYPE: 'MODEM_TYPE',
  DEVICE_MODEL: 'DEVICE_MODEL',
  SYNC_STATUS: 'SYNC_STATUS',
};

const SCIENTIFIC_NOTATION_RE = /^\s*\d+(?:[.,]\d+)?e[+-]?\d+\s*$/i;

export function isBlankOrDash(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return trimmed === '-' || lower === 'null' || lower === 'n/a' || lower === 'undefined';
}

export function cleanTextField(value: unknown, preserveEmptyDash = false): string {
  if (value === null || value === undefined) return '';
  let str = String(value).trim();
  if (!str) return '';

  // Unwrap Excel formula text wrapping like ="0812345"
  if (str.startsWith('="') && str.endsWith('"') && str.length >= 3) {
    str = str.slice(2, -1).trim();
  }
  // Strip accidental single-quote spreadsheet prefix when read back
  if (str.startsWith("'") && str.length > 1) {
    str = str.slice(1).trim();
  }

  if (!preserveEmptyDash && isBlankOrDash(str)) {
    return '';
  }

  return str;
}

export function normalizeCustomerTextRecord(
  raw: Record<string, unknown>
): CustomerRecord {
  const result: CustomerRecord = {};
  for (const [key, val] of Object.entries(raw)) {
    const clean = cleanTextField(val, false);
    result[key] = clean;
  }
  for (const col of CANONICAL_CUSTOMER_COLUMNS) {
    if (result[col] === undefined) {
      result[col] = '';
    }
  }
  return result;
}

export function isContactMissing(customer: CustomerRecord): {
  missingPhone: boolean;
  missingEmail: boolean;
  missingAny: boolean;
} {
  const missingPhone = isBlankOrDash(customer.BP_PHONE);
  const missingEmail = isBlankOrDash(customer.BP_EMAIL);
  return {
    missingPhone,
    missingEmail,
    missingAny: missingPhone || missingEmail,
  };
}

export function getCustomerIdentityKey(customer: CustomerRecord): string {
  const bp = cleanTextField(customer.BUSINESSPARTNERID);
  const ca = cleanTextField(customer.CONTRACTACCOUNT);
  const cn = cleanTextField(customer.CONTRACTNUMBER);
  if (bp && ca) return `bp_ca:${bp}|${ca}`;
  if (bp && cn) return `bp_cn:${bp}|${cn}`;
  if (ca) return `ca:${ca}`;
  if (cn) return `cn:${cn}`;
  if (bp) return `bp:${bp}`;
  return '';
}

function normalizeHeaderName(rawHeader: string): string {
  const cleaned = rawHeader
    .replace(/^\uFEFF/, '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  return HEADER_ALIASES[cleaned] || cleaned;
}

function detectDelimiter(headerLine: string): string {
  const counts = {
    '\t': 0,
    ';': 0,
    ',': 0,
  };
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && (ch === '\t' || ch === ';' || ch === ',')) {
      counts[ch]++;
    }
  }
  if (counts['\t'] > 0 && counts['\t'] >= counts[','] && counts['\t'] >= counts[';']) {
    return '\t';
  }
  if (counts[';'] > counts[',']) {
    return ';';
  }
  return ',';
}

function splitDelimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

export interface ParsedMetabaseData {
  delimiter: string;
  headers: string[];
  mappedHeaders: string[];
  unmappedHeaders: string[];
  rows: CustomerRecord[];
  scientificNotationWarnings: string[];
  hasIdentityColumn: boolean;
}

function formatUtcDateForSheet(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseMetabaseMatrix(
  matrix: unknown[][],
  delimiter = ','
): ParsedMetabaseData {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return {
      delimiter,
      headers: [],
      mappedHeaders: [],
      unmappedHeaders: [],
      rows: [],
      scientificNotationWarnings: [],
      hasIdentityColumn: false,
    };
  }

  const nonEmptyRows = matrix.filter(
    (row) =>
      Array.isArray(row) &&
      row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );

  if (nonEmptyRows.length < 2) {
    const firstRowHeaders = (nonEmptyRows[0] || []).map((h) => String(h ?? '').trim());
    return {
      delimiter,
      headers: firstRowHeaders,
      mappedHeaders: [],
      unmappedHeaders: [],
      rows: [],
      scientificNotationWarnings: [],
      hasIdentityColumn: false,
    };
  }

  const rawHeaders = nonEmptyRows[0].map((h) => String(h ?? ''));
  const canonicalSet = new Set<string>(CANONICAL_CUSTOMER_COLUMNS);
  canonicalSet.add('SYNC_STATUS');

  const normalizedHeaders = rawHeaders.map(normalizeHeaderName);
  const mappedHeaders = Array.from(
    new Set(normalizedHeaders.filter((h) => canonicalSet.has(h)))
  );
  const unmappedHeaders = Array.from(
    new Set(normalizedHeaders.filter((h) => h !== '' && !canonicalSet.has(h)))
  );

  const hasIdentityColumn =
    mappedHeaders.includes('BUSINESSPARTNERID') ||
    mappedHeaders.includes('CONTRACTACCOUNT');

  const warningsSet = new Set<string>();
  const rows: CustomerRecord[] = [];

  for (let r = 1; r < nonEmptyRows.length; r++) {
    const rawRow = nonEmptyRows[r];
    const record: CustomerRecord = {};
    let hasValue = false;

    for (let c = 0; c < normalizedHeaders.length; c++) {
      const colName = normalizedHeaders[c];
      if (!colName) continue;
      const cellRaw = rawRow[c];

      let cleanVal = '';
      if (cellRaw instanceof Date && !Number.isNaN(cellRaw.getTime())) {
        cleanVal = formatUtcDateForSheet(cellRaw);
      } else {
        cleanVal = cleanTextField(cellRaw ?? '', false);
      }

      if (
        STRING_PROTECTED_FIELDS.has(colName) &&
        cleanVal &&
        SCIENTIFIC_NOTATION_RE.test(cleanVal)
      ) {
        warningsSet.add(
          `Baris ${r + 1} kolom ${colName} berisi notasi ilmiah ("${cleanVal}"). Gunakan export asli Metabase (.xlsx / .csv) tanpa menimpa di Excel.`
        );
      }

      record[colName] = cleanVal;
      if (cleanVal !== '') {
        hasValue = true;
      }
    }

    if (hasValue) {
      rows.push(record);
    }
  }

  return {
    delimiter,
    headers: normalizedHeaders,
    mappedHeaders,
    unmappedHeaders,
    rows,
    scientificNotationWarnings: Array.from(warningsSet).slice(0, 8),
    hasIdentityColumn,
  };
}

export function parseMetabaseText(rawText: string): ParsedMetabaseData {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      delimiter: ',',
      headers: [],
      mappedHeaders: [],
      unmappedHeaders: [],
      rows: [],
      scientificNotationWarnings: [],
      hasIdentityColumn: false,
    };
  }

  const firstNewline = trimmed.search(/\r?\n/);
  const firstLine = firstNewline === -1 ? trimmed : trimmed.slice(0, firstNewline);
  const delimiter = detectDelimiter(firstLine);
  const matrix = splitDelimitedRows(trimmed, delimiter);
  return parseMetabaseMatrix(matrix, delimiter);
}

export interface MergeUpdatedItem {
  existing: CustomerRecord;
  merged: CustomerRecord;
  changedFields: string[];
  contactPreserved: boolean;
  contactUpdatedFromMetabase: boolean;
}

export interface MergeNewItem {
  record: CustomerRecord;
}

export interface MergePreviewSummary {
  totalExisting: number;
  totalIncoming: number;
  updatedCount: number;
  unchangedCount: number;
  newCount: number;
  missingFromExportCount: number;
  emptyPhoneAfterCount: number;
  emptyEmailAfterCount: number;
  emptyContactAfterCount: number;
  duplicateIncomingSkipped: number;
  unmatchedWithoutIdCount: number;
}

export interface MergePreviewResult {
  summary: MergePreviewSummary;
  updatedItems: MergeUpdatedItem[];
  unchangedItems: CustomerRecord[];
  newItems: MergeNewItem[];
  missingItems: CustomerRecord[];
  mergedAllRecords: CustomerRecord[];
  missingKeys: string[];
}

export interface MergeOptions {
  markMissingAsNotInExport: boolean;
  importedHeaders?: string[];
  syncTimestamp?: string;
}

export function computeMetabaseMerge(
  existingRows: CustomerRecord[],
  incomingRows: CustomerRecord[],
  options: MergeOptions
): MergePreviewResult {
  const syncTimestamp = options.syncTimestamp || new Date().toISOString();
  const importedHeadersSet = new Set<string>(
    options.importedHeaders && options.importedHeaders.length > 0
      ? options.importedHeaders
      : Array.from(
          new Set(incomingRows.flatMap((row) => Object.keys(row)))
        )
  );

  // Build lookups over existing rows
  const byBpCa = new Map<string, number>();
  const byBpCn = new Map<string, number>();
  const byCaCount = new Map<string, number>();
  const byCaIdx = new Map<string, number>();
  const byBpCount = new Map<string, number>();
  const byBpIdx = new Map<string, number>();

  existingRows.forEach((row, index) => {
    const bp = cleanTextField(row.BUSINESSPARTNERID);
    const ca = cleanTextField(row.CONTRACTACCOUNT);
    const cn = cleanTextField(row.CONTRACTNUMBER);

    if (bp && ca) {
      byBpCa.set(`${bp}|${ca}`, index);
    }
    if (bp && cn) {
      byBpCn.set(`${bp}|${cn}`, index);
    }
    if (ca) {
      byCaCount.set(ca, (byCaCount.get(ca) || 0) + 1);
      byCaIdx.set(ca, index);
    }
    if (bp) {
      byBpCount.set(bp, (byBpCount.get(bp) || 0) + 1);
      byBpIdx.set(bp, index);
    }
  });

  // Count incoming BPs to prevent ambiguous fallback matching for multi-contract BPs
  const incomingBpCount = new Map<string, number>();
  for (const row of incomingRows) {
    const bp = cleanTextField(row.BUSINESSPARTNERID);
    if (bp) {
      incomingBpCount.set(bp, (incomingBpCount.get(bp) || 0) + 1);
    }
  }

  const matchedExistingIndices = new Set<number>();
  const seenNewKeys = new Set<string>();
  const updatedByExistingIndex = new Map<number, MergeUpdatedItem>();
  const unchangedExistingIndices = new Set<number>();
  const newItems: MergeNewItem[] = [];

  let duplicateIncomingSkipped = 0;
  let unmatchedWithoutIdCount = 0;

  for (const rawIncoming of incomingRows) {
    const incoming = normalizeCustomerTextRecord(rawIncoming);
    const bp = cleanTextField(incoming.BUSINESSPARTNERID);
    const ca = cleanTextField(incoming.CONTRACTACCOUNT);
    const cn = cleanTextField(incoming.CONTRACTNUMBER);

    if (!bp && !ca && !cn) {
      unmatchedWithoutIdCount++;
      continue;
    }

    let matchIndex: number | undefined;
    if (bp && ca && byBpCa.has(`${bp}|${ca}`)) {
      matchIndex = byBpCa.get(`${bp}|${ca}`);
    } else if (bp && cn && byBpCn.has(`${bp}|${cn}`)) {
      matchIndex = byBpCn.get(`${bp}|${cn}`);
    } else if (ca && byCaCount.get(ca) === 1) {
      matchIndex = byCaIdx.get(ca);
    } else if (
      bp &&
      byBpCount.get(bp) === 1 &&
      incomingBpCount.get(bp) === 1 &&
      !ca
    ) {
      matchIndex = byBpIdx.get(bp);
    }

    if (matchIndex !== undefined) {
      if (matchedExistingIndices.has(matchIndex)) {
        duplicateIncomingSkipped++;
        continue;
      }
      matchedExistingIndices.add(matchIndex);

      const existing = existingRows[matchIndex];
      const merged: CustomerRecord = { ...existing };
      const changedFields: string[] = [];
      let contactPreserved = false;
      let contactUpdatedFromMetabase = false;

      for (const col of CANONICAL_CUSTOMER_COLUMNS) {
        if (!importedHeadersSet.has(col)) continue;

        const existingVal = cleanTextField(existing[col]);
        const incomingVal = cleanTextField(incoming[col]);

        if (PROTECTED_CONTACT_FIELDS.has(col)) {
          if (!isBlankOrDash(incomingVal)) {
            if (incomingVal !== existingVal) {
              merged[col] = incomingVal;
              changedFields.push(col);
              contactUpdatedFromMetabase = true;
            }
          } else if (!isBlankOrDash(existingVal)) {
            merged[col] = existingVal;
            contactPreserved = true;
          } else {
            merged[col] = '';
          }
          continue;
        }

        // Operational / descriptive fields from Metabase
        if (!isBlankOrDash(incomingVal)) {
          if (incomingVal !== existingVal) {
            merged[col] = incomingVal;
            changedFields.push(col);
          }
        }
      }

      // Row appeared in latest Metabase export, so clear missing-from-export marker if it had one
      if (cleanTextField(existing.SYNC_STATUS) === MISSING_EXPORT_STATUS) {
        merged.SYNC_STATUS = '';
        changedFields.push('SYNC_STATUS');
      } else {
        merged.SYNC_STATUS = '';
      }
      merged.LAST_SYNC_AT = syncTimestamp;

      if (changedFields.length > 0) {
        updatedByExistingIndex.set(matchIndex, {
          existing,
          merged,
          changedFields,
          contactPreserved,
          contactUpdatedFromMetabase,
        });
      } else {
        unchangedExistingIndices.add(matchIndex);
      }
    } else {
      const newKey = getCustomerIdentityKey(incoming);
      if (newKey && seenNewKeys.has(newKey)) {
        duplicateIncomingSkipped++;
        continue;
      }
      if (newKey) seenNewKeys.add(newKey);

      const newRecord: CustomerRecord = {
        ...incoming,
        BP_PHONE: cleanTextField(incoming.BP_PHONE),
        BP_EMAIL: cleanTextField(incoming.BP_EMAIL),
        BILLING_PHONE: cleanTextField(incoming.BILLING_PHONE),
        BILLING_EMAIL: cleanTextField(incoming.BILLING_EMAIL),
        SYNC_STATUS: '',
        LAST_SYNC_AT: syncTimestamp,
      };
      newItems.push({ record: newRecord });
    }
  }

  const missingItems: CustomerRecord[] = [];
  const missingKeys: string[] = [];
  const updatedItems: MergeUpdatedItem[] = [];
  const unchangedItems: CustomerRecord[] = [];
  const mergedAllRecords: CustomerRecord[] = [];

  existingRows.forEach((existing, index) => {
    if (matchedExistingIndices.has(index)) {
      const updated = updatedByExistingIndex.get(index);
      if (updated) {
        updatedItems.push(updated);
        mergedAllRecords.push(updated.merged);
      } else {
        const cleanExisting: CustomerRecord = {
          ...existing,
          SYNC_STATUS: '',
        };
        unchangedItems.push(cleanExisting);
        mergedAllRecords.push(cleanExisting);
      }
    } else {
      const key = getCustomerIdentityKey(existing);
      if (options.markMissingAsNotInExport) {
        const marked: CustomerRecord = {
          ...existing,
          SYNC_STATUS: MISSING_EXPORT_STATUS,
        };
        missingItems.push(marked);
        if (key) missingKeys.push(key);
        mergedAllRecords.push(marked);
      } else {
        mergedAllRecords.push(existing);
      }
    }
  });

  for (const item of newItems) {
    mergedAllRecords.push(item.record);
  }

  let emptyPhoneAfterCount = 0;
  let emptyEmailAfterCount = 0;
  let emptyContactAfterCount = 0;

  for (const row of mergedAllRecords) {
    const contactState = isContactMissing(row);
    if (contactState.missingPhone) emptyPhoneAfterCount++;
    if (contactState.missingEmail) emptyEmailAfterCount++;
    if (contactState.missingAny) emptyContactAfterCount++;
  }

  return {
    summary: {
      totalExisting: existingRows.length,
      totalIncoming: incomingRows.length,
      updatedCount: updatedItems.length,
      unchangedCount: unchangedItems.length,
      newCount: newItems.length,
      missingFromExportCount: missingItems.length,
      emptyPhoneAfterCount,
      emptyEmailAfterCount,
      emptyContactAfterCount,
      duplicateIncomingSkipped,
      unmatchedWithoutIdCount,
    },
    updatedItems,
    unchangedItems,
    newItems,
    missingItems,
    mergedAllRecords,
    missingKeys,
  };
}

export const APPS_SCRIPT_SETUP_CODE = `// Tempel kode ini di Google Apps Script (Extensions -> Apps Script) pada Spreadsheet Anda,
// lalu Deploy -> Manage deployments -> Edit -> Version: New version -> Deploy.

const SHEET_NAME = 'Data Customer';
const TEXT_COLUMNS = new Set([
  'BUSINESSPARTNERID',
  'CONTRACTACCOUNT',
  'CONTRACTNUMBER',
  'BP_PHONE',
  'BILLING_PHONE',
  'SALESCODE',
  'BUNDLE_ID',
  'ADDRESSID',
  'ADDRESSID_INST',
  'TOTAL_TICKET'
]);

function doGet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) {
    return jsonResponse({ ok: false, error: 'Tab "' + SHEET_NAME + '" tidak ditemukan.' });
  }
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return jsonResponse([]);

  const headers = values[0].map(h => String(h).trim());
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(cell => String(cell).trim() === '')) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) obj[headers[c]] = String(row[c] ?? '').trim();
    }
    rows.push(obj);
  }
  return jsonResponse(rows);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(body.sheetName || SHEET_NAME);
    if (!sheet) {
      return jsonResponse({ ok: false, error: 'Tab "' + (body.sheetName || SHEET_NAME) + '" tidak ditemukan.' });
    }

    const lastCol = Math.max(1, sheet.getLastColumn());
    const headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h).trim());
    const colIndex = {};
    headers.forEach((h, idx) => { if (h) colIndex[h] = idx + 1; });

    const ensureColumn = (colName) => {
      if (colIndex[colName]) return colIndex[colName];
      const nextCol = sheet.getLastColumn() + 1;
      sheet.getRange(1, nextCol).setValue(colName);
      colIndex[colName] = nextCol;
      headers.push(colName);
      return nextCol;
    };

    const writeCell = (rowNum, colName, value) => {
      const col = ensureColumn(colName);
      const cell = sheet.getRange(rowNum, col);
      const textVal = value === null || value === undefined ? '' : String(value);
      if (TEXT_COLUMNS.has(colName)) {
        cell.setNumberFormat('@');
      }
      cell.setValue(textVal);
    };

    const lastRow = sheet.getLastRow();
    const allRows = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getDisplayValues() : [];

    const bpCol = (colIndex['BUSINESSPARTNERID'] || 0) - 1;
    const caCol = (colIndex['CONTRACTACCOUNT'] || 0) - 1;
    const cnCol = (colIndex['CONTRACTNUMBER'] || 0) - 1;

    const findRowNum = (key) => {
      const targetBp = String(key.BUSINESSPARTNERID || '').trim();
      const targetCa = String(key.CONTRACTACCOUNT || '').trim();
      const targetCn = String(key.CONTRACTNUMBER || '').trim();
      for (let i = 0; i < allRows.length; i++) {
        const r = allRows[i];
        const bp = bpCol >= 0 ? String(r[bpCol] || '').trim() : '';
        const ca = caCol >= 0 ? String(r[caCol] || '').trim() : '';
        const cn = cnCol >= 0 ? String(r[cnCol] || '').trim() : '';
        if (targetBp && targetCa && bp === targetBp && ca === targetCa) return i + 2;
        if (targetBp && targetCn && bp === targetBp && cn === targetCn) return i + 2;
        if (!targetBp && targetCa && ca === targetCa) return i + 2;
      }
      return -1;
    };

    if (body.action === 'update_customer') {
      const rowNum = findRowNum(body.key || {});
      if (rowNum === -1) {
        return jsonResponse({ ok: false, error: 'Data customer tidak ditemukan di Google Sheet.' });
      }
      const updates = body.updates || {};
      Object.keys(updates).forEach((colName) => {
        writeCell(rowNum, colName, updates[colName]);
      });
      return jsonResponse({ ok: true, updatedRows: 1 });
    }

    if (body.action === 'upsert_customers') {
      let updatedRows = 0;
      let insertedRows = 0;
      let markedMissing = 0;

      const updates = Array.isArray(body.updates) ? body.updates : [];
      updates.forEach((item) => {
        const rowNum = findRowNum(item.key || item);
        if (rowNum !== -1) {
          const fields = item.fields || item;
          Object.keys(fields).forEach((colName) => {
            if (colName === 'key') return;
            writeCell(rowNum, colName, fields[colName]);
          });
          updatedRows++;
        }
      });

      const inserts = Array.isArray(body.inserts) ? body.inserts : [];
      inserts.forEach((rowObj) => {
        const nextRow = sheet.getLastRow() + 1;
        Object.keys(rowObj).forEach((colName) => {
          writeCell(nextRow, colName, rowObj[colName]);
        });
        insertedRows++;
      });

      const missingKeys = Array.isArray(body.markMissingKeys) ? body.markMissingKeys : [];
      if (missingKeys.length > 0) {
        missingKeys.forEach((key) => {
          const rowNum = findRowNum(key);
          if (rowNum !== -1) {
            writeCell(rowNum, 'SYNC_STATUS', 'TIDAK_ADA_DI_EXPORT');
            markedMissing++;
          }
        });
      }

      return jsonResponse({ ok: true, updatedRows, insertedRows, markedMissing });
    }

    return jsonResponse({ ok: false, error: 'Action tidak dikenali.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}`;
