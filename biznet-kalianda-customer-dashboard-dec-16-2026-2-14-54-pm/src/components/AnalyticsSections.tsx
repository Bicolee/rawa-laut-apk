import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { CreditCard, Medal, TrendingUp } from 'lucide-react';
import {
  MONTH_NAMES,
  PROMO_MODEM_CODES,
  SALES_CODE_NAMES,
  type CustomerRecord,
} from '../types/customer';
import {
  formatNumber,
  getMonthName,
  getSalesLabel,
  parseDate,
} from '../utils/customerUtils';
import { ChartCanvas } from './ChartCanvas';

interface AnalyticsSharedProps {
  allCustomers: CustomerRecord[];
  uniqueSalesCodes: string[];
  onSelectCustomer: (customer: CustomerRecord) => void;
  onOpenVa: (customer: CustomerRecord) => void;
  onOpenChartDetail: (customers: CustomerRecord[], title: string) => void;
}

/* 1. Status Customer per Sales Code */
export function CustomerStatusAnalysis({
  allCustomers,
  onOpenChartDetail,
}: Pick<AnalyticsSharedProps, 'allCustomers' | 'onOpenChartDetail'>) {
  const rows = useMemo(() => {
    const map: Record<
      string,
      { ACTIVE: number; SUSPENDED: number; TERMINATED: number; OTHER: number; Total: number }
    > = {};

    for (const c of allCustomers) {
      const code = c.SALESCODE || 'Tidak Diketahui';
      const st = (c.STATUS || '').toUpperCase();
      if (!map[code]) {
        map[code] = { ACTIVE: 0, SUSPENDED: 0, TERMINATED: 0, OTHER: 0, Total: 0 };
      }
      if (st === 'ACTIVE') map[code].ACTIVE++;
      else if (st === 'SUSPENDED') map[code].SUSPENDED++;
      else if (st === 'TERMINATED') map[code].TERMINATED++;
      else map[code].OTHER++;
      map[code].Total++;
    }

    return Object.entries(map).sort((a, b) => b[1].Total - a[1].Total);
  }, [allCustomers]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, [, st]) => ({
        ACTIVE: acc.ACTIVE + st.ACTIVE,
        SUSPENDED: acc.SUSPENDED + st.SUSPENDED,
        TERMINATED: acc.TERMINATED + st.TERMINATED,
        Total: acc.Total + st.Total,
      }),
      { ACTIVE: 0, SUSPENDED: 0, TERMINATED: 0, Total: 0 }
    );
  }, [rows]);

  const handleCellClick = (salesCode: string, status?: string) => {
    const filtered = allCustomers.filter((c) => {
      const codeMatch = (c.SALESCODE || 'Tidak Diketahui') === salesCode;
      if (!status) return codeMatch;
      return codeMatch && (c.STATUS || '').toUpperCase() === status;
    });
    const title = status
      ? `Customer ${status} — ${getSalesLabel(salesCode)}`
      : `Semua Customer — ${getSalesLabel(salesCode)}`;
    onOpenChartDetail(filtered, title);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-200">
        <h2 className="text-lg font-bold text-slate-900">Status Customer per Sales Code</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Klik angka pada tabel untuk melihat daftar pelanggan terkait
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                Sales Code
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                ACTIVE
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                SUSPENDED
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                TERMINATED
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada data status customer.
                </td>
              </tr>
            ) : (
              rows.map(([code, st]) => (
                <tr key={code} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {getSalesLabel(code)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => handleCellClick(code, 'ACTIVE')}
                      className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                    >
                      {formatNumber(st.ACTIVE)}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => handleCellClick(code, 'SUSPENDED')}
                      className="text-amber-700 font-semibold hover:underline cursor-pointer"
                    >
                      {formatNumber(st.SUSPENDED)}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => handleCellClick(code, 'TERMINATED')}
                      className="text-rose-700 font-semibold hover:underline cursor-pointer"
                    >
                      {formatNumber(st.TERMINATED)}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => handleCellClick(code)}
                      className="text-slate-900 font-bold hover:underline cursor-pointer"
                    >
                      {formatNumber(st.Total)}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="bg-slate-50 border-t border-slate-200 font-bold">
              <tr>
                <td className="px-4 py-3 text-slate-900">Total Keseluruhan</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700">
                  {formatNumber(totals.ACTIVE)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                  {formatNumber(totals.SUSPENDED)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-rose-700">
                  {formatNumber(totals.TERMINATED)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                  {formatNumber(totals.Total)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

/* 2. Distribusi per Kecamatan */
export function KecamatanAnalysis({
  allCustomers,
  uniqueSalesCodes,
  onOpenChartDetail,
}: Pick<
  AnalyticsSharedProps,
  'allCustomers' | 'uniqueSalesCodes' | 'onOpenChartDetail'
>) {
  const [selectedSalesCode, setSelectedSalesCode] = useState('');

  const { labels, counts } = useMemo(() => {
    const subset = selectedSalesCode
      ? allCustomers.filter((c) => c.SALESCODE === selectedSalesCode)
      : allCustomers;

    const map: Record<string, number> = {};
    for (const c of subset) {
      const kec = c.SUBDISTRICT_INST || 'Tidak Diketahui';
      map[kec] = (map[kec] || 0) + 1;
    }

    const sorted = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    return {
      labels: sorted.map(([k]) => k),
      counts: sorted.map(([, v]) => v),
    };
  }, [allCustomers, selectedSalesCode]);

  const config = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Jumlah Customer',
            data: counts,
            backgroundColor: '#0052CC',
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            anchor: 'end',
            align: 'end',
            color: '#0F172A',
            font: { family: 'JetBrains Mono', size: 11, weight: 'bold' },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#475569' },
            grid: { color: '#E2E8F0' },
          },
          y: {
            ticks: { color: '#0F172A', font: { size: 12 } },
            grid: { display: false },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const idx = elements[0].index;
          const clickedKec = labels[idx];
          const matches = allCustomers.filter((c) => {
            const kecMatch = (c.SUBDISTRICT_INST || 'Tidak Diketahui') === clickedKec;
            const salesMatch = !selectedSalesCode || c.SALESCODE === selectedSalesCode;
            return kecMatch && salesMatch;
          });
          onOpenChartDetail(
            matches,
            `Customer di Kecamatan ${clickedKec}${
              selectedSalesCode ? ` (${getSalesLabel(selectedSalesCode)})` : ''
            }`
          );
        },
      },
    }),
    [labels, counts, allCustomers, selectedSalesCode, onOpenChartDetail]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Top 10 Distribusi Customer per Kecamatan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik batang grafik untuk membuka detail pelanggan di kecamatan tersebut
          </p>
        </div>
        <div className="sm:w-72">
          <select
            aria-label="Filter Sales Code Kecamatan"
            value={selectedSalesCode}
            onChange={(e) => setSelectedSalesCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
          >
            <option value="">Semua Sales Code</option>
            {uniqueSalesCodes.map((code) => (
              <option key={code} value={code}>
                {getSalesLabel(code)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {labels.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Tidak ada data kecamatan untuk Sales Code yang dipilih.
        </div>
      ) : (
        <ChartCanvas config={config} heightClass="h-96" />
      )}
    </div>
  );
}

/* 3. Analisis Bundle Name */
export function BundleNameAnalysis({
  allCustomers,
  onOpenChartDetail,
}: Pick<AnalyticsSharedProps, 'allCustomers' | 'onOpenChartDetail'>) {
  const { labels, counts } = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of allCustomers) {
      const b = c.BUNDLE_NAME || 'Tidak Diketahui';
      map[b] = (map[b] || 0) + 1;
    }
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
    return {
      labels: sorted.map(([k]) => k),
      counts: sorted.map(([, v]) => v),
    };
  }, [allCustomers]);

  const palette = ['#0052CC', '#0284C7', '#0D9488', '#D97706', '#4F46E5', '#64748B'];

  const config = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Jumlah Customer',
            data: counts,
            backgroundColor: labels.map((_, i) => palette[i % palette.length]),
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            anchor: 'end',
            align: 'top',
            color: '#0F172A',
            font: { family: 'JetBrains Mono', size: 11, weight: 'bold' },
          },
        },
        scales: {
          x: {
            ticks: { color: '#0F172A' },
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#475569' },
            grid: { color: '#E2E8F0' },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const clickedBundle = labels[elements[0].index];
          const matches = allCustomers.filter(
            (c) => (c.BUNDLE_NAME || 'Tidak Diketahui') === clickedBundle
          );
          onOpenChartDetail(matches, `Customer Paket: ${clickedBundle}`);
        },
      },
    }),
    [labels, counts, allCustomers, onOpenChartDetail]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          Analisis Customer per Tipe Bundle Name
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Klik batang grafik untuk melihat daftar pelanggan setiap paket
        </p>
      </div>
      {labels.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Tidak ada data Bundle Name yang ditemukan.
        </div>
      ) : (
        <ChartCanvas config={config} heightClass="h-96" />
      )}
    </div>
  );
}

/* 4. Analisis Status Modem */
export function ModemStatusAnalysis({
  allCustomers,
  onOpenChartDetail,
}: Pick<AnalyticsSharedProps, 'allCustomers' | 'onOpenChartDetail'>) {
  const MODEM_DIPINJAMKAN = 'MODEM DIPINJAMKAN';

  const { labels, counts } = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of allCustomers) {
      let status = (c.MODEM_STATUS || 'Tidak Diketahui').toUpperCase();
      const promo = (c.PROMO_CODE || '').toUpperCase();
      if (PROMO_MODEM_CODES.includes(promo)) {
        status = MODEM_DIPINJAMKAN;
      } else if (status === 'RENT') {
        status = 'RENT';
      }
      map[status] = (map[status] || 0) + 1;
    }
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
    return {
      labels: sorted.map(([k]) => k),
      counts: sorted.map(([, v]) => v),
    };
  }, [allCustomers]);

  const total = counts.reduce((a, b) => a + b, 0);
  const colors = ['#0052CC', '#0D9488', '#D97706', '#64748B', '#DC2626'];

  const config = useMemo<ChartConfiguration<'doughnut'>>(
    () => ({
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            label: 'Jumlah Customer',
            data: counts,
            backgroundColor: labels.map((_, i) => colors[i % colors.length]),
            borderColor: '#FFFFFF',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 16,
              color: '#334155',
            },
          },
          datalabels: {
            color: '#FFFFFF',
            font: { family: 'JetBrains Mono', size: 11, weight: 'bold' },
            formatter: (val: number) => {
              if (!total || val === 0) return '';
              return `${((val / total) * 100).toFixed(1)}%`;
            },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const clickedLabel = labels[elements[0].index];
          const matches = allCustomers.filter((c) => {
            const promo = (c.PROMO_CODE || '').toUpperCase();
            const modemStatus = (c.MODEM_STATUS || 'Tidak Diketahui').toUpperCase();
            if (clickedLabel === MODEM_DIPINJAMKAN) {
              return PROMO_MODEM_CODES.includes(promo) || modemStatus === 'RENT';
            }
            if (clickedLabel === 'RENT') {
              return modemStatus === 'RENT' && !PROMO_MODEM_CODES.includes(promo);
            }
            return modemStatus === clickedLabel;
          });
          onOpenChartDetail(matches, `Customer dengan Status Modem: ${clickedLabel}`);
        },
      },
    }),
    [labels, counts, total, allCustomers, onOpenChartDetail]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          Analisis Customer per Status Modem
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Termasuk pengelompokan promo modem (MODEMPROMO25, MODEMWIFIPROMO, MODEMPROMO26)
        </p>
      </div>
      {labels.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Tidak ada data Status Modem yang ditemukan.
        </div>
      ) : (
        <ChartCanvas config={config} heightClass="h-96" />
      )}
    </div>
  );
}

/* 5. Analisis Net Subscribers per Bulan */
export function NetSubsAnalysis({
  allCustomers,
  uniqueSalesCodes,
  onSelectCustomer,
  onOpenVa,
}: Omit<AnalyticsSharedProps, 'onOpenChartDetail'>) {
  const [selectedSalesCode, setSelectedSalesCode] = useState('');
  const [selectedCustomers, setSelectedCustomers] = useState<CustomerRecord[]>([]);
  const [selectedLabel, setSelectedLabel] = useState<string>('');

  const { months, newData, terminatedData, suspendData, netData } = useMemo(() => {
    const subset = selectedSalesCode
      ? allCustomers.filter((c) => c.SALESCODE === selectedSalesCode)
      : allCustomers;

    const monthly: Record<
      string,
      { New: number; Terminated: number; Suspend: number; Net: number }
    > = {};
    const monthSet = new Set<string>();

    const ensure = (ym: string) => {
      monthSet.add(ym);
      if (!monthly[ym]) monthly[ym] = { New: 0, Terminated: 0, Suspend: 0, Net: 0 };
    };

    for (const c of subset) {
      const start = parseDate(c.CONTRACTSTARTDATE);
      if (start) {
        const ym = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
        ensure(ym);
        monthly[ym].New++;
      }

      if ((c.STATUS || '').toUpperCase() === 'TERMINATED') {
        const term = parseDate(c.TERMDATE);
        if (term) {
          const ym = `${term.getFullYear()}-${String(term.getMonth() + 1).padStart(2, '0')}`;
          ensure(ym);
          monthly[ym].Terminated++;
        }
      }

      if ((c.STATUS || '').toUpperCase() === 'SUSPENDED') {
        const exp = parseDate(c.EXPIREDDATE);
        if (exp) {
          const ym = `${exp.getFullYear()}-${String(exp.getMonth() + 1).padStart(2, '0')}`;
          ensure(ym);
          monthly[ym].Suspend++;
        }
      }
    }

    const sortedMonths = Array.from(monthSet).sort();
    for (const m of sortedMonths) {
      monthly[m].Net = monthly[m].New - monthly[m].Terminated;
    }

    return {
      months: sortedMonths,
      newData: sortedMonths.map((m) => monthly[m].New),
      terminatedData: sortedMonths.map((m) => monthly[m].Terminated),
      suspendData: sortedMonths.map((m) => monthly[m].Suspend),
      netData: sortedMonths.map((m) => monthly[m].Net),
    };
  }, [allCustomers, selectedSalesCode]);

  const config = useMemo<ChartConfiguration<'line'>>(
    () => ({
      type: 'line',
      data: {
        labels: months,
        datasets: [
          {
            label: 'Customer Baru',
            data: newData,
            borderColor: '#0D9488',
            backgroundColor: '#0D9488',
            tension: 0.2,
            pointRadius: 4,
            pointHoverRadius: 7,
          },
          {
            label: 'Terminated',
            data: terminatedData,
            borderColor: '#DC2626',
            backgroundColor: '#DC2626',
            tension: 0.2,
            pointRadius: 4,
            pointHoverRadius: 7,
          },
          {
            label: 'Suspend',
            data: suspendData,
            borderColor: '#D97706',
            backgroundColor: '#D97706',
            tension: 0.2,
            pointRadius: 4,
            pointHoverRadius: 7,
          },
          {
            label: 'Net Subs',
            data: netData,
            borderColor: '#0052CC',
            backgroundColor: '#0052CC',
            borderWidth: 2.5,
            tension: 0.2,
            pointRadius: 6,
            pointHoverRadius: 9,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true, color: '#334155' } },
          datalabels: { display: false },
        },
        scales: {
          x: { ticks: { color: '#475569' }, grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#475569' },
            grid: { color: '#E2E8F0' },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const el = elements[0];
          const clickedMonth = months[el.index];
          const datasetLabels = ['Customer Baru', 'Terminated', 'Suspend', 'Net Subs'];
          const clickedType = datasetLabels[el.datasetIndex];

          const matches = allCustomers.filter((c) => {
            if (selectedSalesCode && c.SALESCODE !== selectedSalesCode) return false;

            const isNew = (() => {
              const d = parseDate(c.CONTRACTSTARTDATE);
              if (!d) return false;
              const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
              return ym === clickedMonth;
            })();

            const isTerm = (() => {
              if ((c.STATUS || '').toUpperCase() !== 'TERMINATED') return false;
              const d = parseDate(c.TERMDATE);
              if (!d) return false;
              const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
              return ym === clickedMonth;
            })();

            const isSusp = (() => {
              if ((c.STATUS || '').toUpperCase() !== 'SUSPENDED') return false;
              const d = parseDate(c.EXPIREDDATE);
              if (!d) return false;
              const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
              return ym === clickedMonth;
            })();

            if (clickedType === 'Customer Baru') return isNew;
            if (clickedType === 'Terminated') return isTerm;
            if (clickedType === 'Suspend') return isSusp;
            return isNew || isTerm || isSusp;
          });

          setSelectedCustomers(matches);
          setSelectedLabel(`${clickedType} · Bulan ${clickedMonth}`);
        },
      },
    }),
    [months, newData, terminatedData, suspendData, netData, allCustomers, selectedSalesCode]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Analisis Net Subscribers per Bulan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik titik grafik untuk menampilkan daftar detail pelanggan di bawah
            </p>
          </div>
          <div className="sm:w-72">
            <select
              aria-label="Filter Sales Code Net Subs"
              value={selectedSalesCode}
              onChange={(e) => {
                setSelectedSalesCode(e.target.value);
                setSelectedCustomers([]);
                setSelectedLabel('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
            >
              <option value="">Semua Sales Code</option>
              {uniqueSalesCodes.map((code) => (
                <option key={code} value={code}>
                  {getSalesLabel(code)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {months.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Tidak ada data Net Subscribers untuk kriteria ini.
          </div>
        ) : (
          <ChartCanvas config={config} heightClass="h-96" />
        )}
      </div>

      {/* Detail Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Detail Customer Net Subs
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedLabel
                ? `${selectedLabel} (${formatNumber(selectedCustomers.length)} pelanggan)`
                : 'Klik salah satu titik di grafik untuk memuat rincian'}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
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
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Mulai
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Expired
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Term Date
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {selectedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    {selectedLabel
                      ? 'Tidak ada pelanggan untuk titik yang dipilih.'
                      : 'Belum ada titik grafik yang dipilih.'}
                  </td>
                </tr>
              ) : (
                selectedCustomers.map((c, idx) => (
                  <tr
                    key={`${c.CONTRACTACCOUNT || ''}-${idx}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(c)}
                        className="hover:text-[#0052CC] hover:underline cursor-pointer"
                      >
                        {c.BP_FULLNAME || '-'}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.CONTRACTACCOUNT || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {getSalesLabel(c.SALESCODE)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {c.STATUS || '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.CONTRACTSTARTDATE || '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.EXPIREDDATE || '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.TERMDATE || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenVa(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        VA
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* 6. Daily New Subscribers (MoM) */
export function DailyNewSubscribersAnalysis({
  allCustomers,
  onSelectCustomer,
  onOpenVa,
}: Pick<AnalyticsSharedProps, 'allCustomers' | 'onSelectCustomer' | 'onOpenVa'>) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedCustomers, setSelectedCustomers] = useState<CustomerRecord[]>([]);
  const [selectedDateLabel, setSelectedDateLabel] = useState('');

  const years = useMemo(() => {
    const currentY = new Date().getFullYear();
    const list: number[] = [];
    for (let y = 2023; y <= currentY + 3; y++) list.push(y);
    return list;
  }, []);

  const { labels, dailyCounts, totalNew } = useMemo(() => {
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const arr = new Array<number>(daysInMonth).fill(0);

    for (const c of allCustomers) {
      if ((c.STATUS || '').toUpperCase() !== 'ACTIVE') continue;
      const d = parseDate(c.CONTRACTSTARTDATE);
      if (d && d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
        arr[d.getDate() - 1]++;
      }
    }

    return {
      labels: Array.from({ length: daysInMonth }, (_, i) => `${i + 1}`),
      dailyCounts: arr,
      totalNew: arr.reduce((a, b) => a + b, 0),
    };
  }, [allCustomers, selectedMonth, selectedYear]);

  const config = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'New Subscribers (MoM)',
            data: dailyCounts,
            backgroundColor: '#0D9488',
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            anchor: 'end',
            align: 'top',
            color: '#0F172A',
            font: { family: 'JetBrains Mono', size: 11, weight: 'bold' },
            formatter: (v: number) => (v > 0 ? v : ''),
          },
        },
        scales: {
          x: { ticks: { color: '#475569' }, grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#475569' },
            grid: { color: '#E2E8F0' },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const day = elements[0].index + 1;
          const matches = allCustomers.filter((c) => {
            if ((c.STATUS || '').toUpperCase() !== 'ACTIVE') return false;
            const d = parseDate(c.CONTRACTSTARTDATE);
            return (
              d &&
              d.getFullYear() === selectedYear &&
              d.getMonth() === selectedMonth &&
              d.getDate() === day
            );
          });
          setSelectedCustomers(matches);
          setSelectedDateLabel(`${day} ${getMonthName(selectedMonth)} ${selectedYear}`);
        },
      },
    }),
    [labels, dailyCounts, allCustomers, selectedMonth, selectedYear]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Daily New Subscribers (MoM)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total pelanggan baru {getMonthName(selectedMonth)} {selectedYear}:{' '}
              <span className="font-mono font-bold text-slate-900">
                {formatNumber(totalNew)}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Pilih Bulan"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(Number(e.target.value));
                setSelectedCustomers([]);
                setSelectedDateLabel('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Pilih Tahun"
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setSelectedCustomers([]);
                setSelectedDateLabel('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {totalNew === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Tidak ada data pelanggan baru untuk {getMonthName(selectedMonth)} {selectedYear}.
          </div>
        ) : (
          <ChartCanvas config={config} heightClass="h-80" />
        )}
      </div>

      {/* Daily Detail Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Detail Customer Baru Harian {selectedDateLabel ? `— ${selectedDateLabel}` : ''}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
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
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Tanggal Mulai
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {selectedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Klik batang tanggal pada grafik untuk melihat daftar pelanggan baru.
                  </td>
                </tr>
              ) : (
                selectedCustomers.map((c, idx) => (
                  <tr
                    key={`${c.CONTRACTACCOUNT || ''}-${idx}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(c)}
                        className="hover:text-[#0052CC] hover:underline cursor-pointer"
                      >
                        {c.BP_FULLNAME || '-'}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.CONTRACTACCOUNT || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {getSalesLabel(c.SALESCODE)}
                    </td>
                    <td className="px-4 py-2.5 text-emerald-700 font-semibold whitespace-nowrap">
                      {c.STATUS || '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.CONTRACTSTARTDATE || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenVa(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        VA
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* 7. Forecast & Daily Termination Subscribers */
export function ForecastTerminationAnalysis({
  allCustomers,
  onSelectCustomer,
  onOpenVa,
}: Pick<AnalyticsSharedProps, 'allCustomers' | 'onSelectCustomer' | 'onOpenVa'>) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedCustomers, setSelectedCustomers] = useState<CustomerRecord[]>([]);
  const [selectedDateLabel, setSelectedDateLabel] = useState('');

  const years = useMemo(() => {
    const currentY = new Date().getFullYear();
    const list: number[] = [];
    for (let y = 2023; y <= currentY + 3; y++) list.push(y);
    return list;
  }, []);

  const { labels, actual, forecast, totalActual, totalForecast } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const actualArr = new Array<number>(daysInMonth).fill(0);
    const forecastArr = new Array<number>(daysInMonth).fill(0);

    for (const c of allCustomers) {
      const termDate = parseDate(c.TERMDATE);
      if (
        !termDate ||
        termDate.getFullYear() < 2023 ||
        termDate.getFullYear() !== selectedYear ||
        termDate.getMonth() !== selectedMonth
      ) {
        continue;
      }

      const dayIdx = termDate.getDate() - 1;
      const status = (c.STATUS || '').toUpperCase();
      if (status === 'TERMINATED' && termDate <= today) {
        actualArr[dayIdx]++;
      } else if (status === 'SUSPENDED' && termDate > today) {
        forecastArr[dayIdx]++;
      }
    }

    return {
      labels: Array.from({ length: daysInMonth }, (_, i) => `${i + 1}`),
      actual: actualArr,
      forecast: forecastArr,
      totalActual: actualArr.reduce((a, b) => a + b, 0),
      totalForecast: forecastArr.reduce((a, b) => a + b, 0),
    };
  }, [allCustomers, selectedMonth, selectedYear]);

  const config = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Termination (MoM)',
            data: actual,
            backgroundColor: '#DC2626',
            borderRadius: 4,
          },
          {
            label: 'Forecast Termination',
            data: forecast,
            backgroundColor: '#D97706',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true, color: '#334155' } },
          datalabels: {
            anchor: 'end',
            align: 'top',
            color: '#0F172A',
            font: { family: 'JetBrains Mono', size: 10, weight: 'bold' },
            formatter: (v: number) => (v > 0 ? v : ''),
          },
        },
        scales: {
          x: { ticks: { color: '#475569' }, grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#475569' },
            grid: { color: '#E2E8F0' },
          },
        },
        onClick: (_evt, elements) => {
          if (elements.length === 0) return;
          const el = elements[0];
          const day = el.index + 1;
          const isForecast = el.datasetIndex === 1;
          const targetStatus = isForecast ? 'SUSPENDED' : 'TERMINATED';

          const matches = allCustomers.filter((c) => {
            if ((c.STATUS || '').toUpperCase() !== targetStatus) return false;
            const d = parseDate(c.TERMDATE);
            return (
              d &&
              d.getFullYear() === selectedYear &&
              d.getMonth() === selectedMonth &&
              d.getDate() === day
            );
          });

          setSelectedCustomers(matches);
          setSelectedDateLabel(
            `${day} ${getMonthName(selectedMonth)} ${selectedYear} · ${
              isForecast ? 'Forecast Termination' : 'Termination (MoM)'
            }`
          );
        },
      },
    }),
    [labels, actual, forecast, allCustomers, selectedMonth, selectedYear]
  );

  const hasData = totalActual > 0 || totalForecast > 0;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Daily Termination Subscribers (MoM & Forecast)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Terminasi Aktif:{' '}
              <span className="font-mono font-bold text-rose-700">
                {formatNumber(totalActual)}
              </span>{' '}
              · Forecast Terminasi:{' '}
              <span className="font-mono font-bold text-amber-700">
                {formatNumber(totalForecast)}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Pilih Bulan Forecast"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(Number(e.target.value));
                setSelectedCustomers([]);
                setSelectedDateLabel('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Pilih Tahun Forecast"
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setSelectedCustomers([]);
                setSelectedDateLabel('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!hasData ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Tidak ada data terminasi atau forecast untuk {getMonthName(selectedMonth)}{' '}
            {selectedYear}.
          </div>
        ) : (
          <ChartCanvas config={config} heightClass="h-80" />
        )}
      </div>

      {/* Detail Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Detail Customer Forecast Terminasi{' '}
            {selectedDateLabel ? `— ${selectedDateLabel}` : ''}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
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
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Expired Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Term Date
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {selectedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Klik batang tanggal pada grafik untuk melihat daftar pelanggan terkait.
                  </td>
                </tr>
              ) : (
                selectedCustomers.map((c, idx) => (
                  <tr
                    key={`${c.CONTRACTACCOUNT || ''}-${idx}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(c)}
                        className="hover:text-[#0052CC] hover:underline cursor-pointer"
                      >
                        {c.BP_FULLNAME || '-'}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.CONTRACTACCOUNT || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {getSalesLabel(c.SALESCODE)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {c.STATUS || '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.EXPIREDDATE || '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.TERMDATE || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenVa(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        VA
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* 8. Sales Ranking Section */
export function SalesRankingSection({
  allCustomers,
}: Pick<AnalyticsSharedProps, 'allCustomers'>) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentMonthYear = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  const { newRanking, suspendRanking, termRanking } = useMemo(() => {
    const stats: Record<string, { New: number; Suspended: number; Terminated: number }> =
      {};

    for (const c of allCustomers) {
      const code = c.SALESCODE;
      if (!code) continue;
      if (!stats[code]) stats[code] = { New: 0, Suspended: 0, Terminated: 0 };

      const status = (c.STATUS || '').toUpperCase();

      const contractDate = parseDate(c.CONTRACTSTARTDATE);
      if (status === 'ACTIVE' && contractDate) {
        const ym = `${contractDate.getFullYear()}-${String(
          contractDate.getMonth() + 1
        ).padStart(2, '0')}`;
        if (ym === currentMonthYear) stats[code].New++;
      }

      const expiredDate = parseDate(c.EXPIREDDATE);
      if (status === 'SUSPENDED' && expiredDate) {
        const ym = `${expiredDate.getFullYear()}-${String(
          expiredDate.getMonth() + 1
        ).padStart(2, '0')}`;
        if (ym === currentMonthYear) stats[code].Suspended++;
      }

      const termDate = parseDate(c.TERMDATE);
      if (status === 'TERMINATED' && termDate) {
        const ym = `${termDate.getFullYear()}-${String(
          termDate.getMonth() + 1
        ).padStart(2, '0')}`;
        if (ym === currentMonthYear) stats[code].Terminated++;
      }
    }

    const entries = Object.entries(stats);

    return {
      newRanking: entries
        .filter(([, s]) => s.New > 0)
        .sort((a, b) => b[1].New - a[1].New)
        .slice(0, 3),
      suspendRanking: entries
        .filter(([, s]) => s.Suspended > 0)
        .sort((a, b) => a[1].Suspended - b[1].Suspended)
        .slice(0, 3),
      termRanking: entries
        .filter(([, s]) => s.Terminated > 0)
        .sort((a, b) => a[1].Terminated - b[1].Terminated)
        .slice(0, 3),
    };
  }, [allCustomers, currentMonthYear]);

  const rankBadgeStyles = [
    'bg-amber-100 text-amber-800 border-amber-300',
    'bg-slate-100 text-slate-700 border-slate-300',
    'bg-orange-100 text-orange-800 border-orange-300',
  ];

  const renderCard = (
    title: string,
    subtitle: string,
    data: Array<[string, { New: number; Suspended: number; Terminated: number }]>,
    field: 'New' | 'Suspended' | 'Terminated',
    countColor: string
  ) => (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <Medal className="w-5 h-5 text-slate-400 shrink-0" />
      </div>

      {data.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Tidak ada data untuk bulan ini.
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.map(([code, st], idx) => (
            <div
              key={code}
              className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-7 h-7 rounded-md border flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                    rankBadgeStyles[idx] || rankBadgeStyles[2]
                  }`}
                >
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {SALES_CODE_NAMES[code] || code}
                  </div>
                  <div className="text-xs font-mono text-slate-500">{code}</div>
                </div>
              </div>
              <span
                className={`text-lg font-mono font-bold tabular-nums shrink-0 ${countColor}`}
              >
                {formatNumber(st[field])}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Sales Ranking — {getMonthName(currentMonth)} {currentYear}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Peringkat performa penjualan baru tertinggi serta tingkat suspend & terminasi
            terendah bulan berjalan
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
          <TrendingUp className="w-4 h-4 text-[#0052CC]" />
          Periode Berjalan
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {renderCard(
          'Pelanggan Baru',
          'Terbanyak bulan ini (terbaik)',
          newRanking,
          'New',
          'text-emerald-700'
        )}
        {renderCard(
          'Pelanggan Suspend',
          'Tersedikit bulan ini (terbaik)',
          suspendRanking,
          'Suspended',
          'text-amber-700'
        )}
        {renderCard(
          'Pelanggan Terminasi',
          'Tersedikit bulan ini (terbaik)',
          termRanking,
          'Terminated',
          'text-rose-700'
        )}
      </div>
    </div>
  );
}
