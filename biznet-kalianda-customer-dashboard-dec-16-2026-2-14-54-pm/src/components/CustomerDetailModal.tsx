import { useEffect, useState } from 'react';
import { Check, Copy, CreditCard, Edit3, X } from 'lucide-react';
import type { CustomerRecord, CustomerSegment, TariffMode } from '../types/customer';
import {
  formatAddress,
  formatRupiah,
  getPaymentBreakdown,
  getSalesLabel,
  readStoredTariffMode,
  resolveCustomerSegment,
  saveStoredTariffMode,
} from '../utils/customerUtils';
import { cleanTextField, MISSING_EXPORT_STATUS } from '../utils/metabaseSync';
import { WhatsAppActionGroup } from './WhatsAppActionGroup';

interface CustomerDetailModalProps {
  customer: CustomerRecord | null;
  isAdmin: boolean;
  onClose: () => void;
  onEditCustomer: (customer: CustomerRecord) => void;
  onOpenVa: (customer: CustomerRecord) => void;
}

function CopyableValue({
  value,
  mono = false,
}: {
  value?: string | number;
  mono?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const str = String(value ?? '').trim();

  if (!str) return <span className="text-slate-400">-</span>;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(str);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard fallback skipped silently
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={mono ? 'font-mono tabular-nums text-slate-900' : 'text-slate-900'}>
        {str}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        className="text-slate-400 hover:text-[#0052CC] transition-colors cursor-pointer p-0.5"
        title={`Salin ${str}`}
        aria-label={`Salin ${str}`}
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
    </span>
  );
}

function DetailItem({
  label,
  value,
  mono = false,
  copyable = false,
}: {
  label: string;
  value?: string | number;
  mono?: boolean;
  copyable?: boolean;
}) {
  const display =
    value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value)
      : '-';

  return (
    <div className="py-2 border-b border-slate-100 last:border-b-0 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <div className="text-sm font-medium text-slate-900 sm:text-right break-all">
        {copyable && display !== '-' ? (
          <CopyableValue value={display} mono={mono} />
        ) : (
          <span className={mono ? 'font-mono tabular-nums' : ''}>{display}</span>
        )}
      </div>
    </div>
  );
}

export function CustomerDetailModal({
  customer,
  isAdmin,
  onClose,
  onEditCustomer,
  onOpenVa,
}: CustomerDetailModalProps) {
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

  const handleTariffModeChange = (nextMode: TariffMode) => {
    setTariffMode(nextMode);
    saveStoredTariffMode(nextMode);
  };

  const statusUpper = (customer.STATUS || '').toUpperCase();
  const statusColorClass =
    statusUpper === 'ACTIVE'
      ? 'text-emerald-700'
      : statusUpper === 'SUSPENDED'
        ? 'text-amber-700'
        : statusUpper === 'TERMINATED'
          ? 'text-rose-700'
          : 'text-slate-700';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {customer.BP_FULLNAME || 'Detail Pelanggan'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span className="font-mono tabular-nums">
                {customer.CONTRACTACCOUNT || '-'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${statusColorClass}`}>
                {statusUpper || 'TIDAK DIKETAHUI'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{customer.BUNDLE_NAME || '-'}</span>
              {cleanTextField(customer.SYNC_STATUS) === MISSING_EXPORT_STATUS && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-medium">
                    Tidak ada di export terbaru
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup modal detail"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Identitas & Billing */}
          <div className="border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Identitas & Kontak
            </h3>
            <DetailItem
              label="ID Partner Bisnis"
              value={customer.BUSINESSPARTNERID}
              mono
              copyable
            />
            <DetailItem label="Nama Lengkap" value={customer.BP_FULLNAME} />
            <DetailItem label="Email" value={customer.BP_EMAIL} copyable />
            <DetailItem label="No. Telepon" value={customer.BP_PHONE} mono copyable />
            <DetailItem label="Nama Billing" value={customer.BILLING_NAME} />
            <DetailItem label="Email Billing" value={customer.BILLING_EMAIL} />
            <DetailItem label="Telepon Billing" value={customer.BILLING_PHONE} mono />
          </div>

          {/* Kontrak & Sales */}
          <div className="border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Kontrak & Penjualan
            </h3>
            <DetailItem
              label="Contract Account"
              value={customer.CONTRACTACCOUNT}
              mono
              copyable
            />
            <DetailItem label="Nomor Kontrak" value={customer.CONTRACTNUMBER} mono />
            <DetailItem label="Sales Code" value={getSalesLabel(customer.SALESCODE)} />
            <DetailItem label="Cabang Sales" value={customer.BRANCH_FROM_SALESCODE} />
            <DetailItem label="RO / SM" value={`${customer.RO_FROM_SALESCODE || '-'} / ${customer.SM_FROM_SALESCODE || '-'}`} />
            <DetailItem label="Mulai Kontrak" value={customer.CONTRACTSTARTDATE} mono />
            <DetailItem label="Masa Aktif Sampai" value={customer.EXPIREDDATE} mono />
            <DetailItem label="Tanggal Berakhir (TERMDATE)" value={customer.TERMDATE} mono />
          </div>

          {/* Paket & Perangkat */}
          <div className="border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Layanan & Perangkat
            </h3>
            <DetailItem label="Tipe Layanan" value={customer.SERVICE_TYPE} />
            <DetailItem label="Bundle LOB" value={customer.BUNDLE_LOB} />
            <DetailItem label="Nama Bundle" value={customer.BUNDLE_NAME} />
            <DetailItem label="Kode Promo" value={customer.PROMO_CODE} mono />
            <DetailItem label="Status Modem" value={customer.MODEM_STATUS} />
            <DetailItem label="Tipe Modem" value={customer.MODEM_TYPE} />
            <DetailItem label="Model Perangkat" value={customer.DEVICE_MODEL} />
            <DetailItem label="Total Tiket" value={customer.TOTAL_TICKET} mono />
            <div className="py-2 border-b border-slate-100 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">Skema Tarif</span>
              <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                <select
                  aria-label="Skema tarif tagihan"
                  value={tariffMode}
                  onChange={(e) => handleTariffModeChange(e.target.value as TariffMode)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-[#0052CC] focus:outline-none cursor-pointer"
                >
                  <option value="auto">Otomatis (Jan 2027)</option>
                  <option value="legacy_2026">Tarif 2026</option>
                  <option value="jan_2027">Tarif Jan 2027</option>
                </select>
                <select
                  aria-label="Kategori pelanggan untuk sewa modem"
                  value={customerSegment}
                  onChange={(e) => setCustomerSegment(e.target.value as CustomerSegment)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-[#0052CC] focus:outline-none cursor-pointer"
                >
                  <option value="auto">
                    {autoSegment === 'new' ? 'Auto (New)' : 'Auto (Existing)'}
                  </option>
                  <option value="existing">Existing</option>
                  <option value="new">New Customer</option>
                </select>
              </div>
            </div>
            <DetailItem
              label={`Estimasi Tagihan (${breakdown.appliedTariff === 'jan_2027' ? 'Jan 2027' : '2026'})`}
              value={formatRupiah(breakdown.total)}
              mono
            />
          </div>

          {/* Lokasi Instalasi */}
          <div className="border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Lokasi & Material Instalasi
            </h3>
            <DetailItem label="Kecamatan" value={customer.SUBDISTRICT_INST} />
            <DetailItem label="Kabupaten / Distrik" value={customer.DISTRICT_INST} />
            <DetailItem label="Kota / Provinsi" value={`${customer.CITY_INST || '-'}, ${customer.STATE_INST || '-'}`} />
            <DetailItem label="Alamat Lengkap" value={formatAddress(customer)} />
            <DetailItem label="Nama Material" value={customer.MATERIAL_NAME} />
            <DetailItem label="Deskripsi Material" value={customer.MATERIAL_DESCRIPTION} />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <WhatsAppActionGroup customer={customer} pricingOptions={pricingOptions} />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Tutup
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onEditCustomer(customer)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0052CC] bg-white text-[#0052CC] hover:bg-sky-50 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-4 h-4" />
                Edit / Lengkapi Kontak
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenVa(customer)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="w-4 h-4" />
              Tampilkan VA Pembayaran
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
