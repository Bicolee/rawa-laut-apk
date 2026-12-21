import {
  MODEM_RENT_FEE_EXISTING,
  MODEM_RENT_FEE_NEW_2027,
  MONTH_NAMES,
  PACKAGE_PRICES,
  PACKAGE_PRICES_2027,
  SALES_CODE_NAMES,
  VAT_RATE,
  type CustomerRecord,
  type CustomerSegment,
  type TariffMode,
} from '../types/customer';

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export function getMonthName(monthIndex: number): string {
  return MONTH_NAMES[monthIndex] ?? '';
}

export function getSalesLabel(salesCode?: string): string {
  if (!salesCode) return '-';
  const name = SALES_CODE_NAMES[salesCode];
  return name ? `${name} (${salesCode})` : salesCode;
}

export function formatAddress(customer: CustomerRecord): string {
  const parts = [
    customer.INSTALLATION_ADDRESS1,
    customer.INSTALLATION_ADDRESS2,
    customer.INSTALLATION_ADDRESS3,
    customer.INSTALLATION_ADDRESS4,
  ].filter((part): part is string => typeof part === 'string' && part.trim() !== '');
  return parts.length > 0 ? parts.join(', ') : '-';
}

export function parseDate(dateString?: string): Date | null {
  if (!dateString || typeof dateString !== 'string') return null;
  const trimmed = dateString.trim();
  if (!trimmed) return null;

  // Format YYYY-MM-DD
  const partsDash = trimmed.split('-');
  if (partsDash.length === 3 && partsDash[0].length === 4) {
    const year = parseInt(partsDash[0], 10);
    const month = parseInt(partsDash[1], 10) - 1;
    const day = parseInt(partsDash[2], 10);
    const date = new Date(year, month, day);
    if (!Number.isNaN(date.getTime())) return date;
  }

  // Format DD/MM/YYYY
  const partsSlash = trimmed.split('/');
  if (partsSlash.length === 3) {
    const day = parseInt(partsSlash[0], 10);
    const month = parseInt(partsSlash[1], 10) - 1;
    let year = parseInt(partsSlash[2], 10);
    if (year < 100) {
      year = year < 70 ? 2000 + year : 1900 + year;
    }
    const date = new Date(year, month, day);
    if (!Number.isNaN(date.getTime())) return date;
  }

  const fallback = new Date(trimmed);
  if (!Number.isNaN(fallback.getTime())) return fallback;

  return null;
}

const TARIFF_2027_EFFECTIVE_TIME = new Date(2027, 0, 1).getTime();
const TARIFF_MODE_STORAGE_KEY = 'biznet_tariff_mode';

export function readStoredTariffMode(): TariffMode {
  try {
    const saved = localStorage.getItem(TARIFF_MODE_STORAGE_KEY);
    if (saved === 'auto' || saved === 'legacy_2026' || saved === 'jan_2027') {
      return saved;
    }
  } catch {
    // ignore storage issues
  }
  return 'auto';
}

export function saveStoredTariffMode(mode: TariffMode): void {
  try {
    localStorage.setItem(TARIFF_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage issues
  }
}

export interface PaymentPricingOptions {
  tariffMode?: TariffMode;
  customerSegment?: CustomerSegment;
  contractStartDate?: string;
  referenceDate?: Date;
}

export function resolveCustomerSegment(
  contractStartDate?: string,
  segmentOverride: CustomerSegment = 'auto'
): 'existing' | 'new' {
  if (segmentOverride === 'existing' || segmentOverride === 'new') {
    return segmentOverride;
  }
  const startDate = parseDate(contractStartDate);
  if (startDate && startDate.getTime() >= TARIFF_2027_EFFECTIVE_TIME) {
    return 'new';
  }
  return 'existing';
}

export function resolveEffectiveTariff(
  options?: Pick<PaymentPricingOptions, 'tariffMode' | 'contractStartDate' | 'referenceDate'>
): 'legacy_2026' | 'jan_2027' {
  const mode = options?.tariffMode ?? 'auto';
  if (mode === 'legacy_2026' || mode === 'jan_2027') {
    return mode;
  }
  const now = options?.referenceDate ?? new Date();
  if (now.getTime() >= TARIFF_2027_EFFECTIVE_TIME) {
    return 'jan_2027';
  }
  const contractStart = parseDate(options?.contractStartDate);
  if (contractStart && contractStart.getTime() >= TARIFF_2027_EFFECTIVE_TIME) {
    return 'jan_2027';
  }
  return 'legacy_2026';
}

export interface PaymentBreakdown {
  basePrice: number;
  modemFee: number;
  subtotal: number;
  vatAmount: number;
  total: number;
  packageMatched: boolean;
  appliedTariff: 'legacy_2026' | 'jan_2027';
  appliedSegment: 'existing' | 'new';
}

export function getPaymentBreakdown(
  bundleName?: string,
  modemStatus?: string,
  options?: PaymentPricingOptions
): PaymentBreakdown {
  const normalizedBundle = (bundleName || '').toUpperCase().trim();
  const appliedTariff = resolveEffectiveTariff(options);
  const appliedSegment = resolveCustomerSegment(
    options?.contractStartDate,
    options?.customerSegment ?? 'auto'
  );

  const priceTable = appliedTariff === 'jan_2027' ? PACKAGE_PRICES_2027 : PACKAGE_PRICES;
  const basePrice = priceTable[normalizedBundle] ?? 0;
  const packageMatched = normalizedBundle in priceTable;

  const isRentModem = (modemStatus || '').toUpperCase().trim() === 'RENT';
  const rentFee =
    appliedTariff === 'jan_2027' && appliedSegment === 'new'
      ? MODEM_RENT_FEE_NEW_2027
      : MODEM_RENT_FEE_EXISTING;
  const modemFee = isRentModem ? rentFee : 0;

  const subtotal = basePrice + modemFee;
  const vatAmount = Math.round(subtotal * VAT_RATE);
  const total = Math.round(subtotal + vatAmount);

  return {
    basePrice,
    modemFee,
    subtotal,
    vatAmount,
    total,
    packageMatched,
    appliedTariff,
    appliedSegment,
  };
}

export function calculateTotalPayment(
  bundleName?: string,
  modemStatus?: string,
  options?: PaymentPricingOptions
): number {
  return getPaymentBreakdown(bundleName, modemStatus, options).total;
}

export function normalizePhoneForWhatsApp(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export type WhatsAppTarget = 'default' | 'business' | 'web';

export function buildWhatsAppInvoiceMessage(
  customer: CustomerRecord,
  options?: PaymentPricingOptions
): string {
  const total = calculateTotalPayment(customer.BUNDLE_NAME, customer.MODEM_STATUS, {
    ...options,
    contractStartDate: options?.contractStartDate ?? customer.CONTRACTSTARTDATE,
  });
  const contractAcc = customer.CONTRACTACCOUNT || '-';
  const isMetronet = (customer.BUNDLE_LOB || '').toUpperCase() === 'METRONET';

  const vaLines = isMetronet
    ? [
        `BCA: 711160-${contractAcc}`,
        `Bank Permata: 883100-${contractAcc}`,
        `Bank Mandiri: 895912-${contractAcc}`,
        `OCBC: 903022-${contractAcc}`,
      ]
    : [
        `Bank Permata VA: 899300-${contractAcc}`,
        `Bank BCA VA: 711170-${contractAcc}`,
        `Bank Mandiri VA: 895911-${contractAcc}`,
      ];

  const extraChannelLines = !isMetronet
    ? [
        '',
        `Saluran lain: BNI (wondr / Mobile Banking), MBanking UOB, Indomaret, Alfamart, Alfamidi, Circle K, GoPay, Tokopedia, BRImo, DANA dengan Billing ID *${contractAcc}*.`,
      ]
    : [];

  const customerName = customer.BP_FULLNAME?.trim();
  const greetingLine = customerName
    ? `Hallo Pelanggan Setia Biznet, *${customerName}*`
    : 'Hallo Pelanggan Setia Biznet,';

  return [
    greetingLine,
    '',
    'Berikut informasi tagihan layanan Biznet Anda:',
    `- Billing ID: ${contractAcc}`,
    `- Paket: ${customer.BUNDLE_NAME || '-'}`,
    `- Masa Aktif Sampai: ${customer.EXPIREDDATE || '-'}`,
    `- Masa Tenggang Sampai: ${customer.TERMDATE || '-'}`,
    `- Total Pembayaran: *${formatRupiah(total)}*`,
    '',
    'Mohon segera lakukan pembayaran sebelum masa tenggang berakhir agar layanan tetap aktif.',
    '',
    'Nomor Virtual Account:',
    ...vaLines.map((line) => `- ${line}`),
    ...extraChannelLines,
    '',
    'Terima kasih telah menggunakan layanan Biznet Branch Kalianda.',
  ].join('\n');
}

export function buildWhatsAppInvoiceUrl(
  customer: CustomerRecord,
  target: WhatsAppTarget = 'default',
  options?: PaymentPricingOptions
): string | null {
  const waPhone = normalizePhoneForWhatsApp(customer.BP_PHONE);
  if (!waPhone) return null;

  const encoded = encodeURIComponent(buildWhatsAppInvoiceMessage(customer, options));
  const defaultUrl = `https://wa.me/${waPhone}?text=${encoded}`;

  if (target === 'web') {
    return `https://web.whatsapp.com/send?phone=${waPhone}&text=${encoded}`;
  }

  if (target === 'business') {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    if (/Android/i.test(ua)) {
      return `intent://send?phone=${waPhone}&text=${encoded}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent(defaultUrl)};end`;
    }
    if (/iPhone|iPad|iPod/i.test(ua)) {
      return defaultUrl;
    }
    return `https://web.whatsapp.com/send?phone=${waPhone}&text=${encoded}`;
  }

  return defaultUrl;
}

export function exportCustomersToCsv(
  customers: CustomerRecord[],
  filename = 'data-customer-biznet-kalianda.csv'
): void {
  const headers = [
    'BUSINESSPARTNERID',
    'BP_FULLNAME',
    'BP_EMAIL',
    'BP_PHONE',
    'SALESCODE',
    'SALES_NAME',
    'CONTRACTACCOUNT',
    'BUNDLE_NAME',
    'MODEM_STATUS',
    'STATUS',
    'CONTRACTSTARTDATE',
    'EXPIREDDATE',
    'TERMDATE',
    'SUBDISTRICT_INST',
    'INSTALLATION_ADDRESS',
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = customers.map((c) => [
    c.BUSINESSPARTNERID || '',
    c.BP_FULLNAME || '',
    c.BP_EMAIL || '',
    c.BP_PHONE || '',
    c.SALESCODE || '',
    c.SALESCODE ? SALES_CODE_NAMES[c.SALESCODE] || '' : '',
    c.CONTRACTACCOUNT || '',
    c.BUNDLE_NAME || '',
    c.MODEM_STATUS || '',
    c.STATUS || '',
    c.CONTRACTSTARTDATE || '',
    c.EXPIREDDATE || '',
    c.TERMDATE || '',
    c.SUBDISTRICT_INST || '',
    formatAddress(c),
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join(
      '\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
