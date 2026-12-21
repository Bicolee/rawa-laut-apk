import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Code2, Copy, Check, Save, X } from 'lucide-react';
import type { CustomerRecord } from '../types/customer';
import { APPS_SCRIPT_SETUP_CODE, cleanTextField } from '../utils/metabaseSync';

interface CustomerEditModalProps {
  customer: CustomerRecord | null;
  authToken: string;
  onClose: () => void;
  onSaved: (updatedCustomers: CustomerRecord[], savedCustomerKey: { bp: string; ca: string; cn: string }, fetchedAt?: string) => void;
}

export function CustomerEditModal({
  customer,
  authToken,
  onClose,
  onSaved,
}: CustomerEditModalProps) {
  const [bpPhone, setBpPhone] = useState('');
  const [bpEmail, setBpEmail] = useState('');
  const [bpFullname, setBpFullname] = useState('');
  const [billingPhone, setBillingPhone] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [status, setStatus] = useState('');
  const [expiredDate, setExpiredDate] = useState('');
  const [termDate, setTermDate] = useState('');
  const [contractStartDate, setContractStartDate] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [modemStatus, setModemStatus] = useState('');
  const [salesCode, setSalesCode] = useState('');
  const [bundleName, setBundleName] = useState('');
  const [subdistrictInst, setSubdistrictInst] = useState('');
  const [address1, setAddress1] = useState('');
  const [syncStatus, setSyncStatus] = useState('');

  const [showOtherFields, setShowOtherFields] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAppsScriptSetup, setNeedsAppsScriptSetup] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (!customer) return;
    setBpPhone(cleanTextField(customer.BP_PHONE));
    setBpEmail(cleanTextField(customer.BP_EMAIL));
    setBpFullname(cleanTextField(customer.BP_FULLNAME));
    setBillingPhone(cleanTextField(customer.BILLING_PHONE));
    setBillingEmail(cleanTextField(customer.BILLING_EMAIL));
    setStatus(cleanTextField(customer.STATUS));
    setExpiredDate(cleanTextField(customer.EXPIREDDATE));
    setTermDate(cleanTextField(customer.TERMDATE));
    setContractStartDate(cleanTextField(customer.CONTRACTSTARTDATE));
    setPromoCode(cleanTextField(customer.PROMO_CODE));
    setModemStatus(cleanTextField(customer.MODEM_STATUS));
    setSalesCode(cleanTextField(customer.SALESCODE));
    setBundleName(cleanTextField(customer.BUNDLE_NAME));
    setSubdistrictInst(cleanTextField(customer.SUBDISTRICT_INST));
    setAddress1(cleanTextField(customer.INSTALLATION_ADDRESS1));
    setSyncStatus(cleanTextField(customer.SYNC_STATUS));

    setShowOtherFields(false);
    setError(null);
    setNeedsAppsScriptSetup(false);
    setShowScriptCode(false);
  }, [customer]);

  if (!customer) return null;

  const bpId = cleanTextField(customer.BUSINESSPARTNERID);
  const contractAcc = cleanTextField(customer.CONTRACTACCOUNT);
  const contractNumber = cleanTextField(customer.CONTRACTNUMBER);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SETUP_CODE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNeedsAppsScriptSetup(false);

    const updates: Record<string, string> = {
      BP_PHONE: cleanTextField(bpPhone),
      BP_EMAIL: cleanTextField(bpEmail),
      BP_FULLNAME: cleanTextField(bpFullname),
      BILLING_PHONE: cleanTextField(billingPhone),
      BILLING_EMAIL: cleanTextField(billingEmail),
      STATUS: cleanTextField(status),
      EXPIREDDATE: cleanTextField(expiredDate),
      TERMDATE: cleanTextField(termDate),
      CONTRACTSTARTDATE: cleanTextField(contractStartDate),
      PROMO_CODE: cleanTextField(promoCode),
      MODEM_STATUS: cleanTextField(modemStatus),
      SALESCODE: cleanTextField(salesCode),
      BUNDLE_NAME: cleanTextField(bundleName),
      SUBDISTRICT_INST: cleanTextField(subdistrictInst),
      INSTALLATION_ADDRESS1: cleanTextField(address1),
      SYNC_STATUS: cleanTextField(syncStatus),
    };

    try {
      const res = await fetch('/api/customers/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          key: {
            BUSINESSPARTNERID: bpId,
            CONTRACTACCOUNT: contractAcc,
            CONTRACTNUMBER: contractNumber,
          },
          updates,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setNeedsAppsScriptSetup(Boolean(payload.needsAppsScriptSetup));
        if (payload.needsAppsScriptSetup) {
          setShowScriptCode(true);
        }
        throw new Error(payload.error || 'Gagal menyimpan perubahan ke Google Sheet.');
      }

      if (Array.isArray(payload.data)) {
        onSaved(
          payload.data as CustomerRecord[],
          { bp: bpId, ca: contractAcc, cn: contractNumber },
          payload.fetchedAt
        );
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menyimpan data customer ke Google Sheet.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              Edit Data & Lengkapi Kontak Customer
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              <span>BP: {bpId || '-'}</span>
              <span aria-hidden="true">·</span>
              <span>CA: {contractAcc || '-'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-sans text-slate-700 font-medium">
                {customer.BP_FULLNAME || '-'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Tutup modal edit customer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* Primary Contact Section */}
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Kontak Pelanggan Utama
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nomor HP disimpan sebagai teks agar angka 0 di depan (misal 0812...) tidak hilang di Google Sheet.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="edit-bp-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    No. HP / WhatsApp (BP_PHONE)
                  </label>
                  <input
                    id="edit-bp-phone"
                    type="text"
                    inputMode="tel"
                    autoFocus
                    value={bpPhone}
                    onChange={(e) => setBpPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-[#0052CC] focus:outline-none focus:ring-2 focus:ring-[#0052CC]/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-bp-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email Pelanggan (BP_EMAIL)
                  </label>
                  <input
                    id="edit-bp-email"
                    type="email"
                    value={bpEmail}
                    onChange={(e) => setBpEmail(e.target.value)}
                    placeholder="Contoh: pelanggan@gmail.com"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0052CC] focus:outline-none focus:ring-2 focus:ring-[#0052CC]/20"
                  />
                </div>
              </div>
            </div>

            {/* Expandable Other Fields */}
            <div className="border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowOtherFields((prev) => !prev)}
                className="w-full flex items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer py-1"
              >
                <span>Edit Kolom Operasional & Data Lainnya (Opsional)</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    showOtherFields ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showOtherFields && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Nama Lengkap (BP_FULLNAME)
                    </label>
                    <input
                      type="text"
                      value={bpFullname}
                      onChange={(e) => setBpFullname(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Telepon Billing (BILLING_PHONE)
                    </label>
                    <input
                      type="text"
                      value={billingPhone}
                      onChange={(e) => setBillingPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Email Billing (BILLING_EMAIL)
                    </label>
                    <input
                      type="email"
                      value={billingEmail}
                      onChange={(e) => setBillingEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Status (STATUS)
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    >
                      <option value="">-</option>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                      <option value="TERMINATED">TERMINATED</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Status Modem (MODEM_STATUS)
                    </label>
                    <input
                      type="text"
                      value={modemStatus}
                      onChange={(e) => setModemStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Masa Aktif (EXPIREDDATE)
                    </label>
                    <input
                      type="text"
                      value={expiredDate}
                      onChange={(e) => setExpiredDate(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Masa Tenggang (TERMDATE)
                    </label>
                    <input
                      type="text"
                      value={termDate}
                      onChange={(e) => setTermDate(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Mulai Kontrak (CONTRACTSTARTDATE)
                    </label>
                    <input
                      type="text"
                      value={contractStartDate}
                      onChange={(e) => setContractStartDate(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Kode Promo (PROMO_CODE)
                    </label>
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Nama Paket (BUNDLE_NAME)
                    </label>
                    <input
                      type="text"
                      value={bundleName}
                      onChange={(e) => setBundleName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Sales Code (SALESCODE)
                    </label>
                    <input
                      type="text"
                      value={salesCode}
                      onChange={(e) => setSalesCode(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Kecamatan (SUBDISTRICT_INST)
                    </label>
                    <input
                      type="text"
                      value={subdistrictInst}
                      onChange={(e) => setSubdistrictInst(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Status Sync (SYNC_STATUS)
                    </label>
                    <select
                      value={syncStatus}
                      onChange={(e) => setSyncStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    >
                      <option value="">Normal (Ada di export)</option>
                      <option value="TIDAK_ADA_DI_EXPORT">Tidak Ada di Export Terbaru</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Alamat Instalasi 1 (INSTALLATION_ADDRESS1)
                    </label>
                    <input
                      type="text"
                      value={address1}
                      onChange={(e) => setAddress1(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Error Alert */}
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2 text-xs text-rose-800">
                <div className="font-bold text-rose-900">
                  Gagal Menyimpan ke Google Sheet
                </div>
                <p>{error}</p>
                {needsAppsScriptSetup && (
                  <button
                    type="button"
                    onClick={() => setShowScriptCode((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0052CC] hover:underline cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    {showScriptCode ? 'Sembunyikan Kode Apps Script' : 'Lihat Kode Apps Script (doPost)'}
                  </button>
                )}
              </div>
            )}

            {showScriptCode && (
              <div className="border border-slate-200 bg-slate-50 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Tambahkan fungsi doPost() ke Apps Script lalu deploy versi baru
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0052CC] text-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedScript ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedScript ? 'Tersalin' : 'Salin'}
                  </button>
                </div>
                <pre className="max-h-44 overflow-auto rounded-lg bg-slate-900 text-slate-100 p-2.5 text-[11px] font-mono">
                  {APPS_SCRIPT_SETUP_CODE}
                </pre>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan ke Sheet...' : 'Simpan ke Google Sheet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
