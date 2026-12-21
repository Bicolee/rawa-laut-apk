import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Edit3,
  RotateCcw,
  Search,
  Upload,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import type { CustomerRecord } from '../types/customer';
import {
  exportCustomersToCsv,
  formatAddress,
  formatNumber,
  getSalesLabel,
} from '../utils/customerUtils';
import {
  cleanTextField,
  isContactMissing,
  MISSING_EXPORT_STATUS,
} from '../utils/metabaseSync';
import { ChartCanvas } from './ChartCanvas';

export type ContactFilterMode =
  | ''
  | 'missing_any'
  | 'missing_phone'
  | 'missing_email'
  | 'complete'
  | 'missing_export';

interface OverviewSectionProps {
  allCustomers: CustomerRecord[];
  uniqueSalesCodes: string[];
  uniqueKecamatans: string[];
  isAdmin: boolean;
  contactFilter: ContactFilterMode;
  onContactFilterChange: (next: ContactFilterMode) => void;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onEditCustomer: (customer: CustomerRecord) => void;
  onOpenVa: (customer: CustomerRecord) => void;
  onOpenMetabaseImport: () => void;
  onOpenChartDetail: (customers: CustomerRecord[], title: string) => void;
}

type SortField = 'BP_FULLNAME' | 'SALESCODE' | 'STATUS';
type SortOrder = 'asc' | 'desc';

export function OverviewSection({
  allCustomers,
  uniqueSalesCodes,
  uniqueKecamatans,
  isAdmin,
  contactFilter,
  onContactFilterChange,
  onSelectCustomer,
  onEditCustomer,
  onOpenVa,
  onOpenMetabaseImport,
  onOpenChartDetail,
}: OverviewSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [salesCodeFilter, setSalesCodeFilter] = useState('');
  const [kecamatanFilter, setKecamatanFilter] = useState('');
  const [sortField, setSortField] = useState<SortField>('BP_FULLNAME');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const summary = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let terminated = 0;
    let missingPhone = 0;
    let missingEmail = 0;
    let missingAnyContact = 0;
    let missingFromExport = 0;

    for (const c of allCustomers) {
      const status = (c.STATUS || '').toUpperCase();
      if (status === 'ACTIVE') active++;
      else if (status === 'SUSPENDED') suspended++;
      else if (status === 'TERMINATED') terminated++;

      const contact = isContactMissing(c);
      if (contact.missingPhone) missingPhone++;
      if (contact.missingEmail) missingEmail++;
      if (contact.missingAny) missingAnyContact++;
      if (cleanTextField(c.SYNC_STATUS) === MISSING_EXPORT_STATUS) {
        missingFromExport++;
      }
    }

    const total = allCustomers.length;
    const pct = (val: number) =>
      total > 0 ? `${((val / total) * 100).toFixed(1)}%` : '0%';

    return {
      active,
      suspended,
      terminated,
      total,
      activePct: pct(active),
      suspendedPct: pct(suspended),
      terminatedPct: pct(terminated),
      missingPhone,
      missingEmail,
      missingAnyContact,
      missingFromExport,
    };
  }, [allCustomers]);

  const salesSummaryRows = useMemo(() => {
    const map: Record<
      string,
      { active: number; suspended: number; terminated: number; total: number }
    > = {};

    for (const c of allCustomers) {
      const code = c.SALESCODE || 'Lainnya';
      const status = (c.STATUS || '').toUpperCase();
      if (!map[code]) {
        map[code] = { active: 0, suspended: 0, terminated: 0, total: 0 };
      }
      if (status === 'ACTIVE') map[code].active++;
      else if (status === 'SUSPENDED') map[code].suspended++;
      else if (status === 'TERMINATED') map[code].terminated++;
      map[code].total++;
    }

    return Object.entries(map).sort((a, b) => b[1].total - a[1].total);
  }, [allCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const filtered = allCustomers.filter((c) => {
      const matchesSearch =
        q === '' ||
        (c.BP_FULLNAME || '').toLowerCase().includes(q) ||
        (c.BP_EMAIL || '').toLowerCase().includes(q) ||
        (c.BUSINESSPARTNERID || '').toLowerCase().includes(q) ||
        (c.CONTRACTACCOUNT || '').toLowerCase().includes(q) ||
        (c.BP_PHONE || '').toLowerCase().includes(q) ||
        formatAddress(c).toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === '' ||
        (c.STATUS || '').toUpperCase() === statusFilter.toUpperCase();

      const matchesSales =
        salesCodeFilter === '' || (c.SALESCODE || '') === salesCodeFilter;

      const matchesKecamatan =
        kecamatanFilter === '' || (c.SUBDISTRICT_INST || '') === kecamatanFilter;

      const contactState = isContactMissing(c);
      const isMissingExport = cleanTextField(c.SYNC_STATUS) === MISSING_EXPORT_STATUS;
      const matchesContactOrSync =
        contactFilter === ''
          ? true
          : contactFilter === 'missing_any'
            ? contactState.missingAny
            : contactFilter === 'missing_phone'
              ? contactState.missingPhone
              : contactFilter === 'missing_email'
                ? contactState.missingEmail
                : contactFilter === 'complete'
                  ? !contactState.missingAny
                  : contactFilter === 'missing_export'
                    ? isMissingExport
                    : true;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesSales &&
        matchesKecamatan &&
        matchesContactOrSync
      );
    });

    return [...filtered].sort((a, b) => {
      const valA = String(a[sortField] || '').toLowerCase();
      const valB = String(b[sortField] || '').toLowerCase();
      const cmp = valA.localeCompare(valB, 'id');
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [
    allCustomers,
    searchTerm,
    statusFilter,
    salesCodeFilter,
    kecamatanFilter,
    contactFilter,
    sortField,
    sortOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredCustomers.slice(start, start + itemsPerPage);
  }, [filteredCustomers, safePage, itemsPerPage]);

  const hasActiveFilter =
    searchTerm !== '' ||
    statusFilter !== '' ||
    salesCodeFilter !== '' ||
    kecamatanFilter !== '' ||
    contactFilter !== '';

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('');
    setSalesCodeFilter('');
    setKecamatanFilter('');
    onContactFilterChange('');
    setCurrentPage(1);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
    setCurrentPage(1);
  };

  const statusChartConfig = useMemo<ChartConfiguration<'doughnut'>>(() => {
    const labels = ['ACTIVE', 'SUSPENDED', 'TERMINATED'];
    const values = [summary.active, summary.suspended, summary.terminated];

    return {
      type: 'doughnut',
      data: {
        labels: ['Active', 'Suspended', 'Terminated'],
        datasets: [
          {
            label: 'Jumlah Customer',
            data: values,
            backgroundColor: ['#0052CC', '#D97706', '#DC2626'],
            borderColor: '#FFFFFF',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 16,
              color: '#334155',
              font: { family: 'Plus Jakarta Sans', size: 12, weight: 600 },
            },
          },
          datalabels: {
            color: '#FFFFFF',
            font: { family: 'JetBrains Mono', size: 11, weight: 'bold' },
            formatter: (val: number) => {
              if (summary.total === 0 || val === 0) return '';
              return `${((val / summary.total) * 100).toFixed(1)}%`;
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = Number(ctx.raw || 0);
                const pct =
                  summary.total > 0 ? ((raw / summary.total) * 100).toFixed(1) : '0.0';
                return ` ${ctx.label}: ${formatNumber(raw)} (${pct}%)`;
              },
            },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const idx = elements[0].index;
          const targetStatus = labels[idx];
          const matches = allCustomers.filter(
            (c) => (c.STATUS || '').toUpperCase() === targetStatus
          );
          onOpenChartDetail(matches, `Customer dengan Status: ${targetStatus}`);
        },
      },
    };
  }, [summary, allCustomers, onOpenChartDetail]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, safePage - Math.floor(maxButtons / 2));
    const end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [safePage, totalPages]);

  const startIndex = filteredCustomers.length === 0 ? 0 : (safePage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(safePage * itemsPerPage, filteredCustomers.length);

  return (
    <div className="space-y-6">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'ACTIVE' ? '' : 'ACTIVE');
            setCurrentPage(1);
          }}
          className={`text-left bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
            statusFilter === 'ACTIVE'
              ? 'border-[#0052CC] ring-2 ring-[#0052CC]/15'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Customer Active</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatNumber(summary.active)}
            </span>
            <span className="text-xs font-mono tabular-nums text-emerald-700 font-semibold">
              {summary.activePct}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'SUSPENDED' ? '' : 'SUSPENDED');
            setCurrentPage(1);
          }}
          className={`text-left bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
            statusFilter === 'SUSPENDED'
              ? 'border-amber-500 ring-2 ring-amber-500/15'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Customer Suspend</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatNumber(summary.suspended)}
            </span>
            <span className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
              {summary.suspendedPct}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'TERMINATED' ? '' : 'TERMINATED');
            setCurrentPage(1);
          }}
          className={`text-left bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
            statusFilter === 'TERMINATED'
              ? 'border-rose-500 ring-2 ring-rose-500/15'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Customer Terminated
            </span>
            <UserX className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatNumber(summary.terminated)}
            </span>
            <span className="text-xs font-mono tabular-nums text-rose-700 font-semibold">
              {summary.terminatedPct}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('');
            setCurrentPage(1);
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Data Customer
            </span>
            <Users className="w-4 h-4 text-[#0052CC]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatNumber(summary.total)}
            </span>
            <span className="text-xs text-slate-500">All Time</span>
          </div>
        </button>
      </div>

      {/* Chart + Quick Sales Summary Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Distribusi Status Customer
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik segmen grafik untuk melihat daftar pelanggan
            </p>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <ChartCanvas config={statusChartConfig} heightClass="h-64" />
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Ringkasan per Sales Code
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik baris untuk memfilter tabel daftar customer di bawah
              </p>
            </div>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">Sales</th>
                  <th className="py-2.5 px-3 text-right">Active</th>
                  <th className="py-2.5 px-3 text-right">Suspend</th>
                  <th className="py-2.5 px-3 text-right">Terminated</th>
                  <th className="py-2.5 pl-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesSummaryRows.slice(0, 6).map(([code, stats]) => {
                  const isSelected = salesCodeFilter === code;
                  return (
                    <tr
                      key={code}
                      onClick={() => {
                        setSalesCodeFilter(isSelected ? '' : code);
                        setCurrentPage(1);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-900 whitespace-nowrap">
                        {getSalesLabel(code)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                        {formatNumber(stats.active)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                        {formatNumber(stats.suspended)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                        {formatNumber(stats.terminated)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatNumber(stats.total)}
                      </td>
                    </tr>
                  );
                })}
                {salesSummaryRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500 text-xs">
                      Belum ada data sales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Customer Directory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Daftar Customer</h2>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                Menampilkan {formatNumber(startIndex)}–{formatNumber(endIndex)} dari{' '}
                {formatNumber(filteredCustomers.length)} data cocok (Total{' '}
                {formatNumber(allCustomers.length)})
                {summary.missingAnyContact > 0 && (
                  <>
                    {' '}
                    ·{' '}
                    <button
                      type="button"
                      onClick={() => {
                        onContactFilterChange(
                          contactFilter === 'missing_any' ? '' : 'missing_any'
                        );
                        setCurrentPage(1);
                      }}
                      className="text-amber-700 font-semibold hover:underline cursor-pointer"
                    >
                      {formatNumber(summary.missingAnyContact)} belum lengkap kontak (HP:{' '}
                      {formatNumber(summary.missingPhone)} · Email:{' '}
                      {formatNumber(summary.missingEmail)})
                    </button>
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Filter
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenMetabaseImport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0052CC] bg-white text-[#0052CC] hover:bg-sky-50 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import Metabase
                </button>
              )}
              <button
                type="button"
                onClick={() => exportCustomersToCsv(filteredCustomers)}
                disabled={filteredCustomers.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama, ID partner, akun kontrak, no. HP, alamat..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              >
                <option value="">Semua Status</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="TERMINATED">TERMINATED</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter Sales Code"
                value={salesCodeFilter}
                onChange={(e) => {
                  setSalesCodeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              >
                <option value="">Semua Sales</option>
                {uniqueSalesCodes.map((code) => (
                  <option key={code} value={code}>
                    {getSalesLabel(code)}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter Kecamatan"
                value={kecamatanFilter}
                onChange={(e) => {
                  setKecamatanFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              >
                <option value="">Semua Kecamatan</option>
                {uniqueKecamatans.map((kec) => (
                  <option key={kec} value={kec}>
                    {kec}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter Kelengkapan Kontak & Sync"
                value={contactFilter}
                onChange={(e) => {
                  onContactFilterChange(e.target.value as ContactFilterMode);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              >
                <option value="">Semua Kontak</option>
                <option value="missing_any">
                  No HP / Email Kosong ({formatNumber(summary.missingAnyContact)})
                </option>
                <option value="missing_phone">
                  No HP Kosong ({formatNumber(summary.missingPhone)})
                </option>
                <option value="missing_email">
                  Email Kosong ({formatNumber(summary.missingEmail)})
                </option>
                <option value="complete">Kontak Lengkap</option>
                <option value="missing_export">
                  Tidak di Export Terbaru ({formatNumber(summary.missingFromExport)})
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  ID Partner
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('BP_FULLNAME')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Nama Lengkap
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Kontak
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('SALESCODE')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Sales Code
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Akun Kontrak
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Alamat Instalasi
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('STATUS')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Status
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {paginatedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    Tidak ada data customer yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                paginatedCustomers.map((customer, idx) => {
                  const statusUpper = (customer.STATUS || '').toUpperCase();
                  const statusClass =
                    statusUpper === 'ACTIVE'
                      ? 'text-emerald-700 font-semibold'
                      : statusUpper === 'SUSPENDED'
                        ? 'text-amber-700 font-semibold'
                        : statusUpper === 'TERMINATED'
                          ? 'text-rose-700 font-semibold'
                          : 'text-slate-600';

                  const contactState = isContactMissing(customer);
                  const isMissingExport =
                    cleanTextField(customer.SYNC_STATUS) === MISSING_EXPORT_STATUS;

                  return (
                    <tr
                      key={`${customer.BUSINESSPARTNERID || ''}-${customer.CONTRACTACCOUNT || ''}-${idx}`}
                      onClick={() => onSelectCustomer(customer)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {customer.BUSINESSPARTNERID || '-'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {customer.BP_FULLNAME || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div
                          className={`font-mono tabular-nums text-xs ${
                            contactState.missingPhone
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-800'
                          }`}
                        >
                          {contactState.missingPhone ? 'No. HP kosong' : customer.BP_PHONE}
                        </div>
                        <div
                          className={`text-xs max-w-[190px] truncate ${
                            contactState.missingEmail ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {contactState.missingEmail ? 'Email kosong' : customer.BP_EMAIL}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {getSalesLabel(customer.SALESCODE)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {customer.CONTRACTACCOUNT || '-'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[260px] truncate">
                        {formatAddress(customer)}
                      </td>
                      <td className={`px-4 py-3 whitespace-nowrap text-xs ${statusClass}`}>
                        <div>{customer.STATUS || '-'}</div>
                        {isMissingExport && (
                          <div className="text-[11px] font-normal text-slate-500">
                            Tidak di export terbaru
                          </div>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onEditCustomer(customer)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] text-xs font-semibold transition-colors cursor-pointer"
                              title="Edit kontak & data customer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenVa(customer)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            VA
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>Baris per halaman:</span>
            <select
              aria-label="Baris per halaman"
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {pageNumbers.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`min-w-[34px] h-[34px] px-2 rounded-lg text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                  page === safePage
                    ? 'bg-[#0052CC] text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
