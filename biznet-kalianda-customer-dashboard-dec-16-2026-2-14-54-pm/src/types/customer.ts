export interface CustomerRecord {
  BUSINESSPARTNERID?: string;
  BP_FULLNAME?: string;
  BP_EMAIL?: string;
  BP_PHONE?: string;
  CONTRACTACCOUNT?: string;
  BILLING_NAME?: string;
  BILLING_EMAIL?: string;
  BILLING_PHONE?: string;
  CONTRACTNUMBER?: string;
  SERVICE_TYPE?: string;
  SALESCODE?: string;
  BRANCH_FROM_SALESCODE?: string;
  RO_FROM_SALESCODE?: string;
  SM_FROM_SALESCODE?: string;
  BUNDLE_LOB?: string;
  BUNDLE_ID?: string;
  BUNDLE_NAME?: string;
  MODEM_STATUS?: string;
  PROMO_CODE?: string;
  CONTRACTSTARTDATE?: string;
  EXPIREDDATE?: string;
  STATUS?: string;
  TERMDATE?: string;
  ADDRESSID?: string;
  ADDRESSTYPE?: string;
  ADDRESSID_INST?: string;
  SUBDISTRICT_INST?: string;
  DISTRICT_INST?: string;
  CITY_INST?: string;
  STATE_INST?: string;
  INSTALLATION_ADDRESS1?: string;
  INSTALLATION_ADDRESS2?: string;
  INSTALLATION_ADDRESS3?: string;
  INSTALLATION_ADDRESS4?: string;
  MATERIAL_NAME?: string;
  MATERIAL_DESCRIPTION?: string;
  TOTAL_TICKET?: string | number;
  MODEM_TYPE?: string;
  DEVICE_MODEL?: string;
  SYNC_STATUS?: string;
  LAST_SYNC_AT?: string;
  [key: string]: unknown;
}

export const CANONICAL_CUSTOMER_COLUMNS = [
  'BUSINESSPARTNERID',
  'BP_FULLNAME',
  'BP_EMAIL',
  'BP_PHONE',
  'CONTRACTACCOUNT',
  'BILLING_NAME',
  'BILLING_EMAIL',
  'BILLING_PHONE',
  'CONTRACTNUMBER',
  'SERVICE_TYPE',
  'SALESCODE',
  'BRANCH_FROM_SALESCODE',
  'RO_FROM_SALESCODE',
  'SM_FROM_SALESCODE',
  'BUNDLE_LOB',
  'BUNDLE_ID',
  'BUNDLE_NAME',
  'MODEM_STATUS',
  'PROMO_CODE',
  'CONTRACTSTARTDATE',
  'EXPIREDDATE',
  'STATUS',
  'TERMDATE',
  'ADDRESSID',
  'ADDRESSTYPE',
  'ADDRESSID_INST',
  'SUBDISTRICT_INST',
  'DISTRICT_INST',
  'CITY_INST',
  'STATE_INST',
  'INSTALLATION_ADDRESS1',
  'INSTALLATION_ADDRESS2',
  'INSTALLATION_ADDRESS3',
  'INSTALLATION_ADDRESS4',
  'MATERIAL_NAME',
  'MATERIAL_DESCRIPTION',
  'TOTAL_TICKET',
  'MODEM_TYPE',
  'DEVICE_MODEL',
] as const;

export type AccountRole = 'admin' | 'sales' | 'netop';

export interface UserSession {
  username: string;
  displayName: string;
  role: AccountRole;
  salesCode?: string;
  exp: number;
}

export interface AdminAccountInfo {
  username: string;
  displayName: string;
  role: AccountRole;
  salesCode?: string;
  activated: boolean;
  active: boolean;
  passwordUpdatedAt: string | null;
  lastLoginAt: string | null;
  source: 'script' | 'admin';
}

export type SectionId =
  | 'customerOverview'
  | 'salesRanking'
  | 'customerStatusAnalysis'
  | 'kecamatanAnalysis'
  | 'bundleNameAnalysis'
  | 'modemStatusAnalysis'
  | 'netSubsAnalysis'
  | 'dailyNewSubscribersAnalysis'
  | 'forecastTerminationAnalysis'
  | 'accountManagement';

export const SALES_CODE_NAMES: Record<string, string> = {
  '200602': 'Riski Aprianto',
  '200603': 'Habibi',
  '200604': 'Ananda Ilham Hakiki',
  '200644': 'RISKI APRIANTO',
  '200642': 'HABIBI',
};

export type TariffMode = 'auto' | 'legacy_2026' | 'jan_2027';
export type CustomerSegment = 'auto' | 'existing' | 'new';

export const TARIFF_2027_START_DATE = '2027-01-01';

export const PACKAGE_PRICES: Record<string, number> = {
  'HOME 0D': 150000,
  'HOME 1D': 375000,
  'HOME 2D': 575000,
  'HOME 3D': 700000,
  'METRONET 1D': 1000000,
  'METRONET 2D': 1700000,
};

export const PACKAGE_PRICES_2027: Record<string, number> = {
  ...PACKAGE_PRICES,
  'HOME 0D': 165000,
};

export const VAT_RATE = 0.11;
export const MODEM_RENT_FEE = 50000;
export const MODEM_RENT_FEE_EXISTING = 50000;
export const MODEM_RENT_FEE_NEW_2027 = 60000;
export const PROMO_MODEM_CODES = ['MODEMPROMO25', 'MODEMWIFIPROMO', 'MODEMPROMO26'];

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
