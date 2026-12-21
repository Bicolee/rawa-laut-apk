import { useMemo, useState } from 'react';
import { CreditCard, Search, X } from 'lucide-react';
import type { CustomerRecord } from '../types/customer';
import { getSalesLabel } from '../utils/customerUtils';

interface ChartDetailModalProps {
  isOpen: boolean;
  title: string;
  customers: CustomerRecord[];
  onClose: () => void;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onOpenVa: (customer: CustomerRecord) => void;
}

export function ChartDetailModal({
  isOpen,
  title,
  customers,
  onClose,
  onSelectCustomer,
  onOpenVa,
}: ChartDetailModalProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.BP_FULLNAME || '').toLowerCase().includes(q) ||
        (c.CONTRACTACCOUNT || '').toLowerCase().includes(q) ||
        (c.SUBDISTRICT_INST || '').toLowerCase().includes(q) ||
        (c.BUNDLE_NAME || '').toLowerCase().includes(q)
    );
  }, [customers, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-6xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              Menampilkan {filtered.length} dari {customers.length} pelanggan
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari di daftar ini..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto flex-1">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Nama Lengkap
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Akun Kontrak
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Sales
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Mulai
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Expired
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Bundle
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Kecamatan
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada pelanggan untuk kriteria ini.
                  </td>
                </tr>
              ) : (
                filtered.map((customer, idx) => {
                  const statusUpper = (customer.STATUS || '').toUpperCase();
                  const statusClass =
                    statusUpper === 'ACTIVE'
                      ? 'text-emerald-700 font-semibold'
                      : statusUpper === 'SUSPENDED'
                        ? 'text-amber-700 font-semibold'
                        : statusUpper === 'TERMINATED'
                          ? 'text-rose-700 font-semibold'
                          : 'text-slate-600';

                  return (
                    <tr
                      key={`${customer.BUSINESSPARTNERID || ''}-${customer.CONTRACTACCOUNT || ''}-${idx}`}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(customer)}
                          className="hover:text-[#0052CC] hover:underline text-left cursor-pointer"
                        >
                          {customer.BP_FULLNAME || '-'}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {customer.CONTRACTACCOUNT || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                        {getSalesLabel(customer.SALESCODE)}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {customer.CONTRACTSTARTDATE || '-'}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {customer.EXPIREDDATE || '-'}
                      </td>
                      <td className={`px-4 py-2.5 whitespace-nowrap ${statusClass}`}>
                        {customer.STATUS || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                        {customer.BUNDLE_NAME || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                        {customer.SUBDISTRICT_INST || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenVa(customer)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] text-xs font-medium transition-colors cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          VA
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-sm font-medium cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
