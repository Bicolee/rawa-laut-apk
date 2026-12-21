import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type { CustomerRecord } from '../types/customer';
import { formatNumber } from '../utils/customerUtils';
import {
  APPS_SCRIPT_SETUP_CODE,
  cleanTextField,
  computeMetabaseMerge,
  isContactMissing,
  parseMetabaseText,
  type MergePreviewSummary,
  type ParsedMetabaseData,
} from '../utils/metabaseSync';
import { parseMetabaseXlsxFile, type ParsedXlsxSheet } from '../utils/xlsxImport';

interface MetabaseImportModalProps {
  isOpen: boolean;
  authToken: string;
  existingCustomers: CustomerRecord[];
  onClose: () => void;
  onSyncSuccess: (updatedCustomers: CustomerRecord[], fetchedAt?: string) => void;
  onFilterMissingContacts: () => void;
}

type PreviewTab = 'updated' | 'new' | 'missing';

export function MetabaseImportModal({
  isOpen,
  authToken,
  existingCustomers,
  onClose,
  onSyncSuccess,
  onFilterMissingContacts,
}: MetabaseImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [xlsxSheets, setXlsxSheets] = useState<ParsedXlsxSheet[] | null>(null);
  const [selectedSheetName, setSelectedSheetName] = useState<string>('');
  const [parsingFile, setParsingFile] = useState(false);
  const [fileParseError, setFileParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [markMissingOverride, setMarkMissingOverride] = useState<boolean | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('updated');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [needsAppsScriptSetup, setNeedsAppsScriptSetup] = useState(false);
  const [showScriptGuide, setShowScriptGuide] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [savedSummary, setSavedSummary] = useState<MergePreviewSummary | null>(null);

  const parsed: ParsedMetabaseData = useMemo(() => {
    if (xlsxSheets && xlsxSheets.length > 0) {
      const matched =
        xlsxSheets.find((s) => s.name === selectedSheetName) || xlsxSheets[0];
      return matched.parsed;
    }
    return parseMetabaseText(rawText);
  }, [xlsxSheets, selectedSheetName, rawText]);

  // Default smart: aktifkan penandaan "Tidak Ada di Export Terbaru" jika jumlah baris >= 30% data tersimpan
  const autoMarkMissing =
    existingCustomers.length > 0 &&
    parsed.rows.length >= Math.max(20, Math.floor(existingCustomers.length * 0.3));
  const markMissingAsNotInExport =
    markMissingOverride !== null ? markMissingOverride : autoMarkMissing;

  const mergePreview = useMemo(() => {
    if (parsed.rows.length === 0) return null;
    return computeMetabaseMerge(existingCustomers, parsed.rows, {
      markMissingAsNotInExport,
      importedHeaders: parsed.mappedHeaders,
    });
  }, [existingCustomers, parsed, markMissingAsNotInExport]);

  if (!isOpen) return null;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setSubmitError(null);
    setFileParseError(null);
    setSavedSummary(null);
    setNeedsAppsScriptSetup(false);
    setFileName(file.name);
    setMarkMissingOverride(null);

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.xls')) {
      setXlsxSheets(null);
      setRawText('');
      setFileParseError(
        'Format Excel lama (.xls) belum didukung langsung. Silakan simpan ulang file sebagai .xlsx atau .csv lalu unggah kembali.'
      );
      return;
    }

    if (lowerName.endsWith('.xlsx')) {
      setParsingFile(true);
      setRawText('');
      try {
        const sheets = await parseMetabaseXlsxFile(file);
        if (sheets.length === 0) {
          throw new Error('File Excel tidak memiliki sheet atau datanya kosong.');
        }
        const preferred =
          sheets.find(
            (s) =>
              s.name.toLowerCase() === 'data customer' &&
              s.parsed.hasIdentityColumn &&
              s.parsed.rows.length > 0
          ) ||
          sheets.find((s) => s.parsed.hasIdentityColumn && s.parsed.rows.length > 0) ||
          sheets.find((s) => s.parsed.rows.length > 0) ||
          sheets[0];
        setXlsxSheets(sheets);
        setSelectedSheetName(preferred.name);
      } catch (err) {
        setXlsxSheets(null);
        setSelectedSheetName('');
        setFileParseError(
          err instanceof Error
            ? `Gagal membaca file Excel (.xlsx): ${err.message}`
            : 'Gagal membaca file Excel (.xlsx). Pastikan file tidak terkunci password.'
        );
      } finally {
        setParsingFile(false);
      }
      return;
    }

    setXlsxSheets(null);
    setSelectedSheetName('');
    const text = await file.text();
    setRawText(text);
  };

  const handleReset = () => {
    setRawText('');
    setFileName(null);
    setXlsxSheets(null);
    setSelectedSheetName('');
    setFileParseError(null);
    setMarkMissingOverride(null);
    setSubmitError(null);
    setSavedSummary(null);
    setNeedsAppsScriptSetup(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SETUP_CODE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConfirmSync = async () => {
    if (!mergePreview || parsed.rows.length === 0 || !parsed.hasIdentityColumn) return;

    setSubmitting(true);
    setSubmitError(null);
    setNeedsAppsScriptSetup(false);

    try {
      const res = await fetch('/api/customers/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          rows: parsed.rows,
          importedHeaders: parsed.mappedHeaders,
          markMissingAsNotInExport,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setNeedsAppsScriptSetup(Boolean(payload.needsAppsScriptSetup));
        if (payload.needsAppsScriptSetup) {
          setShowScriptGuide(true);
        }
        throw new Error(
          payload.error || 'Gagal menyimpan sinkronisasi data ke Google Sheet.'
        );
      }

      if (Array.isArray(payload.data)) {
        onSyncSuccess(payload.data as CustomerRecord[], payload.fetchedAt);
      }
      setSavedSummary(payload.summary || mergePreview.summary);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengirim sinkronisasi ke Google Sheet.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const delimiterLabel =
    parsed.delimiter === 'xlsx'
      ? 'Excel (.xlsx)'
      : parsed.delimiter === '\t'
        ? 'Tab (TSV / Copy-Paste)'
        : parsed.delimiter === ';'
          ? 'Titik Koma (;)'
          : 'Koma (CSV)';

  const hasLoadedInput = Boolean(xlsxSheets && xlsxSheets.length > 0) || rawText.trim() !== '';

  const canSync =
    parsed.rows.length > 0 &&
    parsed.hasIdentityColumn &&
    !parsingFile &&
    !submitting &&
    savedSummary === null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Import & Sinkronisasi Data Metabase
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update kolom operasional terbaru secara aman tanpa menimpa No. HP & Email yang sudah tersimpan di Google Sheet
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowScriptGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              {showScriptGuide ? 'Tutup Kode Apps Script' : 'Kode Apps Script'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup modal import Metabase"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Collapsible Apps Script Reference */}
          {showScriptGuide && (
            <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Kode Google Apps Script (doGet + doPost) untuk Tab &quot;Data Customer&quot;
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Tempel ke Extensions &rarr; Apps Script di Spreadsheet Anda, lalu Deploy &rarr; Manage deployments &rarr; Edit &rarr; Version: New version &rarr; Deploy agar aplikasi dapat menyimpan langsung ke Google Sheet dengan format teks aman.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedScript ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Salin Kode Script
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-slate-900 text-slate-100 p-3 text-xs font-mono leading-relaxed">
                {APPS_SCRIPT_SETUP_CODE}
              </pre>
            </div>
          )}

          {/* Post-Save Success View */}
          {savedSummary ? (
            <div className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Sinkronisasi ke Google Sheet Berhasil
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Data dashboard dan tab &quot;Data Customer&quot; di Google Sheet telah diperbarui. Nomor HP dan email customer lama tetap dipertahankan aman.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Data Ter-update</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#0052CC] mt-1">
                    {formatNumber(savedSummary.updatedCount)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Customer Baru</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {formatNumber(savedSummary.newCount)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Kontak Masih Kosong</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                    {formatNumber(savedSummary.emptyContactAfterCount)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Tidak di Export Terbaru</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-700 mt-1">
                    {formatNumber(savedSummary.missingFromExportCount)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {savedSummary.emptyContactAfterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onFilterMissingContacts();
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Lengkapi {formatNumber(savedSummary.emptyContactAfterCount)} Customer Kontak Kosong
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Import File Lain
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Step 1: Upload Excel / CSV or Paste Metabase */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) void handleFileChange(dropped);
                  }}
                  className={`lg:col-span-5 border border-dashed rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                    isDragging
                      ? 'border-[#0052CC] bg-sky-50'
                      : 'border-slate-300 bg-slate-50/70'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <FileSpreadsheet className="w-4 h-4 text-[#0052CC]" />
                      Upload Excel (.xlsx) / CSV Metabase
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Mendukung file export langsung dari Metabase dalam format{' '}
                      <strong>.xlsx</strong> (Excel), <strong>.csv</strong>, atau{' '}
                      <strong>.tsv</strong>. Angka panjang ID &amp; angka 0 di awal No. HP otomatis dibaca sebagai teks aman.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/tab-separated-values"
                      onChange={(e) => handleFileChange(e.target.files?.[0])}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={parsingFile}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {parsingFile ? 'Membaca File...' : 'Pilih File .xlsx / .csv'}
                      </button>
                      {hasLoadedInput && (
                        <button
                          type="button"
                          onClick={handleReset}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          Bersihkan
                        </button>
                      )}
                    </div>
                    {fileName && (
                      <div className="text-xs text-slate-600 truncate">
                        File: <span className="font-semibold text-slate-900">{fileName}</span>
                      </div>
                    )}
                    {xlsxSheets && xlsxSheets.length > 1 && (
                      <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                        <span className="font-medium whitespace-nowrap">Sheet Excel:</span>
                        <select
                          value={selectedSheetName}
                          onChange={(e) => {
                            setSelectedSheetName(e.target.value);
                            setMarkMissingOverride(null);
                          }}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                        >
                          {xlsxSheets.map((s) => (
                            <option key={s.name} value={s.name}>
                              {s.name} ({formatNumber(s.parsed.rows.length)} baris)
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 flex flex-col gap-1.5">
                  <label
                    htmlFor="metabase-paste-area"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Atau Tempel (Paste) Data dari Metabase / Excel / Google Sheets
                  </label>
                  <textarea
                    id="metabase-paste-area"
                    value={rawText}
                    onChange={(e) => {
                      setXlsxSheets(null);
                      setSelectedSheetName('');
                      setFileName(null);
                      setFileParseError(null);
                      setRawText(e.target.value);
                      setSavedSummary(null);
                      setSubmitError(null);
                      setMarkMissingOverride(null);
                    }}
                    placeholder={
                      xlsxSheets
                        ? `File Excel "${fileName}" aktif (${formatNumber(parsed.rows.length)} baris siap di-preview). Tempel teks di sini jika ingin mengganti dengan paste manual.`
                        : 'BUSINESSPARTNERID\tCONTRACTACCOUNT\tBP_FULLNAME\tSTATUS\tEXPIREDDATE\tTERMDATE\n5501411910\t1000956937\tNITA AFRIANI\tACTIVE\t2027-01-10\t2027-01-20'
                    }
                    rows={6}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:border-[#0052CC] focus:outline-none focus:ring-2 focus:ring-[#0052CC]/20"
                  />
                  {hasLoadedInput && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>Format: {delimiterLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Baris terbaca: {formatNumber(parsed.rows.length)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Kolom dikenali: {parsed.mappedHeaders.length}
                      </span>
                      {parsed.unmappedHeaders.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700">
                            Kolom diabaikan: {parsed.unmappedHeaders.slice(0, 4).join(', ')}
                            {parsed.unmappedHeaders.length > 4 ? '...' : ''}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {fileParseError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>{fileParseError}</div>
                </div>
              )}

              {/* Validation & Scientific Notation Warnings */}
              {hasLoadedInput && !parsingFile && !fileParseError && !parsed.hasIdentityColumn && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    Header wajib menyertakan kolom{' '}
                    <span className="font-mono font-bold">BUSINESSPARTNERID</span> atau{' '}
                    <span className="font-mono font-bold">CONTRACTACCOUNT</span> agar sistem dapat mencocokkan data dengan aman.
                  </div>
                </div>
              )}

              {parsed.scientificNotationWarnings.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 space-y-1 text-xs text-amber-900">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    Peringatan Format Notasi Ilmiah Terdeteksi
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {parsed.scientificNotationWarnings.map((warn, idx) => (
                      <li key={idx}>{warn}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Step 2: Merge Preview Summary & Diff Table */}
              {mergePreview && parsed.hasIdentityColumn && (
                <div className="space-y-4 pt-1">
                  {/* 4 Summary Metrics */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Data Ter-update
                      </div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-[#0052CC] mt-1">
                        {formatNumber(mergePreview.summary.updatedCount)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 tabular-nums">
                        Sama / tidak berubah: {formatNumber(mergePreview.summary.unchangedCount)}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Customer Baru
                      </div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                        {formatNumber(mergePreview.summary.newCount)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Ditambahkan sebagai baris baru
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Masih Kosong HP / Email
                      </div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                        {formatNumber(mergePreview.summary.emptyContactAfterCount)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 tabular-nums">
                        HP: {formatNumber(mergePreview.summary.emptyPhoneAfterCount)} · Email:{' '}
                        {formatNumber(mergePreview.summary.emptyEmailAfterCount)}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Tidak di Export Terbaru
                      </div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-slate-800 mt-1">
                        {formatNumber(mergePreview.summary.missingFromExportCount)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Riwayat tetap aman (tidak dihapus)
                      </div>
                    </div>
                  </div>

                  {/* Missing-Row Handling Toggle & Duplicate Note */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs">
                    <label className="flex items-center gap-2.5 text-slate-700 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markMissingAsNotInExport}
                        onChange={(e) => setMarkMissingOverride(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#0052CC] focus:ring-[#0052CC] cursor-pointer"
                      />
                      <span>
                        Tandai data lama yang tidak muncul di export ini sebagai{' '}
                        <strong>&quot;Tidak Ada di Export Terbaru&quot;</strong> (hapus centang jika hanya mengimport sebagian/tambahan data baru)
                      </span>
                    </label>
                    {mergePreview.summary.duplicateIncomingSkipped > 0 && (
                      <span className="text-amber-700 whitespace-nowrap">
                        Duplikat dilewati: {mergePreview.summary.duplicateIncomingSkipped}
                      </span>
                    )}
                  </div>

                  {/* Preview Filter Tabs */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setPreviewTab('updated')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            previewTab === 'updated'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Ter-update ({formatNumber(mergePreview.updatedItems.length)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTab('new')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            previewTab === 'new'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Customer Baru ({formatNumber(mergePreview.newItems.length)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTab('missing')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            previewTab === 'missing'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Tidak di Export ({formatNumber(mergePreview.missingItems.length)})
                        </button>
                      </div>
                      <span className="text-xs text-slate-500">
                        Pratinjau maks. 100 baris pertama per kategori
                      </span>
                    </div>

                    <div className="max-h-72 overflow-auto">
                      {previewTab === 'updated' && (
                        <table className="min-w-full divide-y divide-slate-200 text-xs">
                          <thead className="bg-white sticky top-0">
                            <tr className="text-left text-slate-500 font-semibold border-b border-slate-200">
                              <th className="px-4 py-2.5 whitespace-nowrap">ID Partner / Kontrak</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Nama Pelanggan</th>
                              <th className="px-4 py-2.5">Perubahan Kolom Operasional</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Kontak (HP & Email)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {mergePreview.updatedItems.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                                  Tidak ada perubahan kolom operasional pada data lama.
                                </td>
                              </tr>
                            ) : (
                              mergePreview.updatedItems.slice(0, 100).map((item, idx) => {
                                const contactState = isContactMissing(item.merged);
                                return (
                                  <tr key={`${item.existing.BUSINESSPARTNERID}-${item.existing.CONTRACTACCOUNT}-${idx}`}>
                                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-700">
                                      <div>{cleanTextField(item.existing.BUSINESSPARTNERID) || '-'}</div>
                                      <div className="text-[11px] text-slate-500">
                                        {cleanTextField(item.existing.CONTRACTACCOUNT) || '-'}
                                      </div>
                                    </td>
                                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                                      {cleanTextField(item.merged.BP_FULLNAME) || '-'}
                                    </td>
                                    <td className="px-4 py-2.5 text-slate-700">
                                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                                        {item.changedFields.slice(0, 5).map((col) => (
                                          <span key={col} className="font-mono text-[11px]">
                                            <span className="text-slate-500">{col}:</span>{' '}
                                            <span className="text-slate-400 line-through">
                                              {cleanTextField(item.existing[col]) || '-'}
                                            </span>{' '}
                                            &rarr;{' '}
                                            <span className="text-slate-900 font-semibold">
                                              {cleanTextField(item.merged[col]) || '-'}
                                            </span>
                                          </span>
                                        ))}
                                        {item.changedFields.length > 5 && (
                                          <span className="text-slate-500">
                                            +{item.changedFields.length - 5} kolom lain
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                      {item.contactUpdatedFromMetabase ? (
                                        <span className="text-[#0052CC] font-semibold">
                                          Diperbarui dari Metabase
                                        </span>
                                      ) : item.contactPreserved ? (
                                        <span className="text-emerald-700 font-semibold">
                                          Kontak lama dipertahankan
                                        </span>
                                      ) : contactState.missingAny ? (
                                        <span className="text-amber-700 font-medium">
                                          Masih kosong
                                        </span>
                                      ) : (
                                        <span className="text-slate-600">Lengkap</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      )}

                      {previewTab === 'new' && (
                        <table className="min-w-full divide-y divide-slate-200 text-xs">
                          <thead className="bg-white sticky top-0">
                            <tr className="text-left text-slate-500 font-semibold border-b border-slate-200">
                              <th className="px-4 py-2.5 whitespace-nowrap">ID Partner / Kontrak</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Nama Pelanggan</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Status & Masa Aktif</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Paket</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Kontak (HP / Email)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {mergePreview.newItems.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                  Tidak ada customer baru pada file ini.
                                </td>
                              </tr>
                            ) : (
                              mergePreview.newItems.slice(0, 100).map((item, idx) => {
                                const rec = item.record;
                                const contactState = isContactMissing(rec);
                                return (
                                  <tr key={`${rec.BUSINESSPARTNERID}-${rec.CONTRACTACCOUNT}-${idx}`}>
                                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-700">
                                      <div>{cleanTextField(rec.BUSINESSPARTNERID) || '-'}</div>
                                      <div className="text-[11px] text-slate-500">
                                        {cleanTextField(rec.CONTRACTACCOUNT) || '-'}
                                      </div>
                                    </td>
                                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                                      {cleanTextField(rec.BP_FULLNAME) || '-'}
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap font-mono tabular-nums text-slate-700">
                                      {cleanTextField(rec.STATUS) || '-'} ·{' '}
                                      {cleanTextField(rec.EXPIREDDATE) || '-'}
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-700">
                                      {cleanTextField(rec.BUNDLE_NAME) || '-'}
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                      {contactState.missingAny ? (
                                        <span className="text-amber-700 font-medium">
                                          Kosong — lengkapi manual setelah simpan
                                        </span>
                                      ) : (
                                        <span className="font-mono text-slate-700">
                                          {rec.BP_PHONE} · {rec.BP_EMAIL}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      )}

                      {previewTab === 'missing' && (
                        <table className="min-w-full divide-y divide-slate-200 text-xs">
                          <thead className="bg-white sticky top-0">
                            <tr className="text-left text-slate-500 font-semibold border-b border-slate-200">
                              <th className="px-4 py-2.5 whitespace-nowrap">ID Partner / Kontrak</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Nama Pelanggan</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Status Tersimpan</th>
                              <th className="px-4 py-2.5 whitespace-nowrap">Keterangan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {mergePreview.missingItems.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                                  {markMissingAsNotInExport
                                    ? 'Semua data tersimpan muncul di export Metabase terbaru.'
                                    : 'Penandaan data tidak muncul dimatikan untuk import sebagian.'}
                                </td>
                              </tr>
                            ) : (
                              mergePreview.missingItems.slice(0, 100).map((row, idx) => (
                                <tr key={`${row.BUSINESSPARTNERID}-${row.CONTRACTACCOUNT}-${idx}`}>
                                  <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-700">
                                    <div>{cleanTextField(row.BUSINESSPARTNERID) || '-'}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {cleanTextField(row.CONTRACTACCOUNT) || '-'}
                                    </div>
                                  </td>
                                  <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                                    {cleanTextField(row.BP_FULLNAME) || '-'}
                                  </td>
                                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-700">
                                    {cleanTextField(row.STATUS) || '-'} ·{' '}
                                    {cleanTextField(row.EXPIREDDATE) || '-'}
                                  </td>
                                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                                    Ditandai &quot;Tidak Ada di Export Terbaru&quot; (tetap disimpan)
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {submitError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2 text-xs text-rose-800">
                  <div className="font-bold text-rose-900">
                    Gagal Menyimpan Sinkronisasi ke Google Sheet
                  </div>
                  <p>{submitError}</p>
                  {needsAppsScriptSetup && (
                    <p className="text-rose-700">
                      Silakan salin kode Google Apps Script di atas, tambahkan ke project Apps Script Spreadsheet Anda, lalu deploy versi baru agar endpoint mendukung penyimpanan data (`doPost`).
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Data dicocokkan menggunakan BUSINESSPARTNERID + CONTRACTACCOUNT agar kontrak ganda tidak tertukar.
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Tutup
            </button>
            {!savedSummary && (
              <button
                type="button"
                onClick={handleConfirmSync}
                disabled={!canSync}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {submitting ? 'Menyimpan ke Google Sheet...' : 'Simpan & Sinkronkan ke Sheet'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
