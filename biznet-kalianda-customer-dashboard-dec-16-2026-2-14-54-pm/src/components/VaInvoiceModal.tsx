import { useEffect, useRef, useState } from 'react';
import { toJpeg } from 'html-to-image';
import { Check, Copy, Download, X } from 'lucide-react';
import type { CustomerRecord, CustomerSegment, TariffMode } from '../types/customer';
import {
  formatRupiah,
  getPaymentBreakdown,
  readStoredTariffMode,
  resolveCustomerSegment,
  saveStoredTariffMode,
} from '../utils/customerUtils';
import { BrandMark } from './BrandMark';
import { WhatsAppActionGroup } from './WhatsAppActionGroup';

interface VaInvoiceModalProps {
  customer: CustomerRecord | null;
  onClose: () => void;
}

export function VaInvoiceModal({ customer, onClose }: VaInvoiceModalProps) {
  const captureRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [tariffMode, setTariffMode] = useState<TariffMode>(readStoredTariffMode);
  const [customerSegment, setCustomerSegment] = useState<CustomerSegment>('auto');

  useEffect(() => {
    if (customer) {
      setTariffMode(readStoredTariffMode());
      setCustomerSegment('auto');
    }
  }, [customer]);

  if (!customer) return null;

  const autoSegment = resolveCustomerSegment(customer.CONTRACTSTARTDATE, 'auto');
  const pricingOptions = {
    tariffMode,
    customerSegment,
    contractStartDate: customer.CONTRACTSTARTDATE,
  };
  const breakdown = getPaymentBreakdown(
    customer.BUNDLE_NAME,
    customer.MODEM_STATUS,
    pricingOptions
  );
  const contractAcc = customer.CONTRACTACCOUNT || '';
  const isMetronet = (customer.BUNDLE_LOB || '').toUpperCase() === 'METRONET';

  const handleTariffModeChange = (nextMode: TariffMode) => {
    setTariffMode(nextMode);
    saveStoredTariffMode(nextMode);
  };

  const vaList = isMetronet
    ? [
        { bank: 'BCA Virtual Account', number: contractAcc ? `711160-${contractAcc}` : '-' },
        { bank: 'Bank Permata VA', number: contractAcc ? `883100-${contractAcc}` : '-' },
        { bank: 'Bank Mandiri VA', number: contractAcc ? `895912-${contractAcc}` : '-' },
        { bank: 'OCBC Virtual Account', number: contractAcc ? `903022-${contractAcc}` : '-' },
      ]
    : [
        { bank: 'Bank Permata Virtual Account', number: contractAcc ? `899300-${contractAcc}` : '-' },
        { bank: 'Bank BCA Virtual Account', number: contractAcc ? `711170-${contractAcc}` : '-' },
        { bank: 'Bank Mandiri Virtual Account', number: contractAcc ? `895911-${contractAcc}` : '-' },
      ];

  const handleCopy = async (key: string, value: string) => {
    if (!value || value === '-') return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadJpg = async () => {
    const node = captureRef.current;
    if (!node) return;
    setDownloading(true);
    setDownloadError(null);

    try {
      const dataUrl = await toJpeg(node, {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
        filter: (domNode) => {
          if (domNode instanceof HTMLElement && domNode.dataset.noExport === 'true') {
            return false;
          }
          return true;
        },
      });
      const link = document.createElement('a');
      const safeName = (customer.BP_FULLNAME || 'Customer').replace(/\s+/g, '_');
      link.download = `VA_Invoice_${safeName}.jpg`;
      link.href = dataUrl;
      link.click();
    } catch {
      setDownloadError('Gagal mengekspor gambar invoice. Silakan coba lagi.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Controls */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">
            Virtual Account Pembayaran
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup modal VA"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tariff & Customer Segment Bar (excluded from JPG capture) */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-slate-600 font-medium flex items-center gap-1.5">
              <span>Tarif:</span>
              <select
                aria-label="Pilih skema tarif"
                value={tariffMode}
                onChange={(e) => handleTariffModeChange(e.target.value as TariffMode)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-800 font-medium focus:border-[#0052CC] focus:outline-none cursor-pointer"
              >
                <option value="auto">Otomatis (Jan 2027)</option>
                <option value="legacy_2026">Tarif Lama (2026)</option>
                <option value="jan_2027">Tarif Baru (Jan 2027)</option>
              </select>
            </label>
            <label className="text-slate-600 font-medium flex items-center gap-1.5">
              <span>Pelanggan:</span>
              <select
                aria-label="Pilih kategori pelanggan"
                value={customerSegment}
                onChange={(e) => setCustomerSegment(e.target.value as CustomerSegment)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-800 font-medium focus:border-[#0052CC] focus:outline-none cursor-pointer"
              >
                <option value="auto">
                  Otomatis ({autoSegment === 'new' ? 'New' : 'Existing'})
                </option>
                <option value="existing">Existing (Sewa Rp 50 rb)</option>
                <option value="new">New Customer (Sewa Rp 60 rb)</option>
              </select>
            </label>
          </div>
          <span className="text-slate-500">
            {breakdown.appliedTariff === 'jan_2027'
              ? 'Aktif: Tarif Jan 2027 (0D Rp 165 rb)'
              : 'Aktif: Tarif 2026 (0D Rp 150 rb)'}
          </span>
        </div>

        {/* Scrollable Invoice Capture Area */}
        <div className="overflow-y-auto flex-1 bg-slate-50 p-4 sm:p-5">
          <div
            ref={captureRef}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            {/* Top accent bar */}
            <div className="h-2 bg-[#0052CC]" />

            <div className="p-6 space-y-5">
              {/* Invoice Header */}
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <BrandMark variant="light" />
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Invoice Tagihan
                  </div>
                  <div className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                    {contractAcc || '-'}
                  </div>
                </div>
              </div>

              {/* Customer Info */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                <div className="col-span-2">
                  <div className="text-xs text-slate-500">Nama Pelanggan</div>
                  <div className="font-bold text-slate-900 text-base">
                    {customer.BP_FULLNAME || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Paket Layanan</div>
                  <div className="font-semibold text-slate-900">
                    {customer.BUNDLE_NAME || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Status Modem</div>
                  <div className="font-semibold text-slate-900">
                    {customer.MODEM_STATUS || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Masa Aktif Sampai</div>
                  <div className="font-mono tabular-nums font-medium text-slate-900">
                    {customer.EXPIREDDATE || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Masa Tenggang (TERMDATE)</div>
                  <div className="font-mono tabular-nums font-medium text-slate-900">
                    {customer.TERMDATE || '-'}
                  </div>
                </div>
              </div>

              {/* Rincian Tagihan */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Paket ({customer.BUNDLE_NAME || '-'})</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(breakdown.basePrice)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    Sewa Modem
                    {breakdown.modemFee > 0 && breakdown.appliedTariff === 'jan_2027'
                      ? ` (${breakdown.appliedSegment === 'new' ? 'New' : 'Existing'})`
                      : ''}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {breakdown.modemFee > 0 ? formatRupiah(breakdown.modemFee) : 'Rp 0'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>PPN (11%)</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(breakdown.vatAmount)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900">Total Pembayaran</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-[#0052CC]">
                    {formatRupiah(breakdown.total)}
                  </span>
                </div>
              </div>

              {/* Daftar Nomor Virtual Account */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Nomor Virtual Account
                </div>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {vaList.map((item) => (
                    <div
                      key={item.bank}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white"
                    >
                      <div>
                        <div className="text-xs text-slate-500">{item.bank}</div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {item.number}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-no-export="true"
                        onClick={() => handleCopy(item.bank, item.number)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-[#0052CC] hover:bg-slate-100 transition-colors cursor-pointer"
                        title={`Salin ${item.bank}`}
                      >
                        {copiedKey === item.bank ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>

                {!isMetronet && (
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    Saluran lain: BNI (wondr / Mobile Banking), MBanking UOB, Indomaret,
                    Alfamart, Alfamidi, Circle K, GoPay, Tokopedia, BRImo, DANA dengan
                    Billing ID{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {contractAcc || '-'}
                    </span>
                    .
                  </p>
                )}
              </div>

              {/* Footer Invoice */}
              <div className="pt-3 border-t border-slate-200 text-center text-xs text-slate-500">
                Terima kasih atas kepercayaan Anda menggunakan layanan Biznet Branch Kalianda.
              </div>
            </div>
          </div>

          {downloadError && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {downloadError}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <WhatsAppActionGroup
              customer={customer}
              pricingOptions={pricingOptions}
              compact
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleDownloadJpg}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Memproses...' : 'Download JPG'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
