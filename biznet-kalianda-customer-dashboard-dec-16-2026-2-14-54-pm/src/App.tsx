import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarClock,
  ChevronDown,
  KeyRound,
  LogOut,
  MapPin,
  Menu,
  Package,
  RefreshCw,
  Router,
  TrendingUp,
  Trophy,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { AccountManagementSection } from './components/AccountManagementSection';
import {
  BundleNameAnalysis,
  CustomerStatusAnalysis,
  DailyNewSubscribersAnalysis,
  ForecastTerminationAnalysis,
  KecamatanAnalysis,
  ModemStatusAnalysis,
  NetSubsAnalysis,
  SalesRankingSection,
} from './components/AnalyticsSections';
import { BrandMark } from './components/BrandMark';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { ChartDetailModal } from './components/ChartDetailModal';
import { CustomerDetailModal } from './components/CustomerDetailModal';
import { CustomerEditModal } from './components/CustomerEditModal';
import { LoginScreen } from './components/LoginScreen';
import { MetabaseImportModal } from './components/MetabaseImportModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverviewSection, type ContactFilterMode } from './components/OverviewSection';
import { PWAInstallButton } from './components/PWAInstallButton';
import { VaInvoiceModal } from './components/VaInvoiceModal';
import type { CustomerRecord, SectionId, UserSession } from './types/customer';
import { cleanTextField } from './utils/metabaseSync';

interface NavItem {
  id: SectionId;
  label: string;
  icon: typeof Users;
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'customerOverview', label: 'Customer Overview', icon: Users },
  { id: 'salesRanking', label: 'Sales Ranking', icon: Trophy },
];

const ANALYSIS_NAV: NavItem[] = [
  { id: 'customerStatusAnalysis', label: 'Status Customer', icon: BarChart3 },
  { id: 'kecamatanAnalysis', label: 'Distribusi Kecamatan', icon: MapPin },
  { id: 'bundleNameAnalysis', label: 'Analisis Bundle Name', icon: Package },
  { id: 'modemStatusAnalysis', label: 'Analisis Status Modem', icon: Router },
  { id: 'netSubsAnalysis', label: 'Analisis Net Subs', icon: Activity },
  { id: 'dailyNewSubscribersAnalysis', label: 'Daily New Subscribers', icon: TrendingUp },
  { id: 'forecastTerminationAnalysis', label: 'Forecast Terminasi', icon: CalendarClock },
];

const SECTION_TITLES: Record<SectionId, string> = {
  customerOverview: 'Customer Overview',
  salesRanking: 'Sales Ranking',
  customerStatusAnalysis: 'Status Customer per Sales Code',
  kecamatanAnalysis: 'Distribusi per Kecamatan',
  bundleNameAnalysis: 'Analisis Bundle Name',
  modemStatusAnalysis: 'Analisis Status Modem',
  netSubsAnalysis: 'Analisis Net Subscribers',
  dailyNewSubscribersAnalysis: 'Daily New Subscribers',
  forecastTerminationAnalysis: 'Forecast Terminasi',
  accountManagement: 'Kelola Akun Karyawan',
};

const AUTH_STORAGE_KEY = 'biznet_kalianda_auth_session';

function readStoredAuthSession(): { token: string; user: UserSession } | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: unknown; user?: unknown };
    if (
      parsed &&
      typeof parsed.token === 'string' &&
      parsed.token.trim() !== '' &&
      parsed.user &&
      typeof parsed.user === 'object'
    ) {
      const userObj = parsed.user as UserSession;
      if (typeof userObj.exp === 'number' && userObj.exp > Date.now() && userObj.username) {
        return { token: parsed.token, user: userObj };
      }
    }
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage issues
  }
  return null;
}

function saveStoredAuthSession(token: string, user: UserSession): void {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token, user }));
  } catch {
    // ignore storage issues
  }
}

function clearStoredAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage issues
  }
}

export default function App() {
  const [initialAuth] = useState(() => readStoredAuthSession());
  const [authToken, setAuthToken] = useState<string | null>(initialAuth?.token ?? null);
  const [user, setUser] = useState<UserSession | null>(initialAuth?.user ?? null);

  const [activeSection, setActiveSection] = useState<SectionId>('customerOverview');
  const [analysisOpen, setAnalysisOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [clockText, setClockText] = useState('');

  // Modal & Filter States
  const [detailCustomer, setDetailCustomer] = useState<CustomerRecord | null>(null);
  const [editCustomer, setEditCustomer] = useState<CustomerRecord | null>(null);
  const [vaCustomer, setVaCustomer] = useState<CustomerRecord | null>(null);
  const [metabaseImportOpen, setMetabaseImportOpen] = useState(false);
  const [contactFilter, setContactFilter] = useState<ContactFilterMode>('');
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [chartModal, setChartModal] = useState<{
    open: boolean;
    title: string;
    customers: CustomerRecord[];
  }>({ open: false, title: '', customers: [] });

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClockText(
        now.toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = useCallback(() => {
    clearStoredAuthSession();
    setAuthToken(null);
    setUser(null);
    setCustomers([]);
    setFetchError(null);
    setDetailCustomer(null);
    setEditCustomer(null);
    setVaCustomer(null);
    setMetabaseImportOpen(false);
    setChangePasswordOpen(false);
    setLogoutConfirmOpen(false);
    setChartModal({ open: false, title: '', customers: [] });
  }, []);

  const loadCustomers = useCallback(
    async (forceRefresh = false) => {
      if (!authToken) return;

      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setFetchError(null);

      try {
        const res = await fetch(
          forceRefresh ? '/api/customers?refresh=1' : '/api/customers',
          {
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          }
        );

        if (res.status === 401) {
          handleLogout();
          return;
        }

        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || 'Gagal memuat data customer.');
        }

        if (!Array.isArray(payload.data)) {
          throw new Error('Format data customer tidak valid.');
        }

        setCustomers(payload.data as CustomerRecord[]);
        const fetchedTime = payload.fetchedAt ? new Date(payload.fetchedAt) : new Date();
        setLastUpdated(
          fetchedTime.toLocaleString('id-ID', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          })
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal memuat data dari Google Sheet.';
        setFetchError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authToken, handleLogout]
  );

  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    fetch('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          handleLogout();
          return;
        }
        if (res.ok) {
          const payload = (await res.json()) as { user?: UserSession };
          if (payload.user) {
            setUser(payload.user);
            saveStoredAuthSession(authToken, payload.user);
          }
        }
      })
      .catch(() => {
        // biarkan tetap berjalan saat offline/jaringan sementara bermasalah
      });
    return () => {
      cancelled = true;
    };
  }, [authToken, handleLogout]);

  useEffect(() => {
    if (authToken) {
      loadCustomers(false);
    }
  }, [authToken, loadCustomers]);

  const uniqueSalesCodes = useMemo(() => {
    const set = new Set<string>();
    for (const c of customers) {
      if (c.SALESCODE) set.add(c.SALESCODE);
    }
    return Array.from(set).sort();
  }, [customers]);

  const uniqueKecamatans = useMemo(() => {
    const set = new Set<string>();
    for (const c of customers) {
      if (c.SUBDISTRICT_INST && c.SUBDISTRICT_INST.trim() !== '') {
        set.add(c.SUBDISTRICT_INST.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [customers]);

  const formatUpdatedTimestamp = useCallback((isoString?: string) => {
    const dt = isoString ? new Date(isoString) : new Date();
    return dt.toLocaleString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }, []);

  const handleOpenChartDetail = useCallback(
    (list: CustomerRecord[], title: string) => {
      setChartModal({ open: true, title, customers: list });
    },
    []
  );

  const handleNavigate = (sectionId: SectionId) => {
    setActiveSection(sectionId);
    setMobileSidebarOpen(false);
  };

  if (!authToken || !user) {
    return (
      <>
        <LoginScreen
          onLoginSuccess={(token, loggedUser) => {
            saveStoredAuthSession(token, loggedUser);
            setAuthToken(token);
            setUser(loggedUser);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-200 flex flex-col border-r border-slate-800 transform transition-transform duration-200 ease-out md:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <BrandMark variant="dark" />
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 md:hidden cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0052CC] text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <button
              type="button"
              onClick={() => setAnalysisOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
            >
              <span>Analisis Data</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  analysisOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {analysisOpen && (
              <div className="mt-1 space-y-1">
                {ANALYSIS_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0052CC] text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {(user.role === 'admin' || user.role === 'netop') && (
            <div>
              <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Administrasi
              </div>
              <button
                type="button"
                onClick={() => handleNavigate('accountManagement')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  activeSection === 'accountManagement'
                    ? 'bg-[#0052CC] text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <UserCog className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {user.role === 'admin' ? 'Kelola Akun Karyawan' : 'Akses User'}
                </span>
              </button>
            </div>
          )}
        </nav>

        {/* User Profile, Change Password & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {user.displayName}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {user.username} ·{' '}
              {user.role === 'admin'
                ? 'Admin'
                : user.role === 'netop'
                  ? 'Netop'
                  : 'Sales'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setChangePasswordOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/40 text-slate-200 hover:bg-slate-800 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Ubah Password
          </button>
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 md:hidden cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">Branch Kalianda</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-800 font-medium truncate">
                  {SECTION_TITLES[activeSection]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="hidden lg:inline-block text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
              {clockText}
            </span>
            <PWAInstallButton variant="topbar" />
            <button
              type="button"
              onClick={() => loadCustomers(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Memuat...' : 'Muat Ulang Data'}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeSection === 'accountManagement' &&
          (user.role === 'admin' || user.role === 'netop') ? (
            <AccountManagementSection
              authToken={authToken}
              currentUsername={user.username}
              isAdmin={user.role === 'admin'}
            />
          ) : loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
                  >
                    <div className="h-3 w-24 bg-slate-200 rounded" />
                    <div className="h-7 w-16 bg-slate-200 rounded mt-3" />
                  </div>
                ))}
              </div>
              <div className="h-96 bg-white border border-slate-200 rounded-xl p-6 animate-pulse">
                <div className="h-4 w-48 bg-slate-200 rounded mb-4" />
                <div className="h-72 bg-slate-100 rounded-lg" />
              </div>
            </div>
          ) : fetchError ? (
            <div className="bg-white border border-rose-200 rounded-xl p-6 text-center space-y-3">
              <div className="text-base font-bold text-rose-700">
                Gagal Memuat Data Pelanggan
              </div>
              <p className="text-sm text-slate-600 max-w-lg mx-auto">{fetchError}</p>
              <button
                type="button"
                onClick={() => loadCustomers(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              {activeSection === 'customerOverview' && (
                <OverviewSection
                  allCustomers={customers}
                  uniqueSalesCodes={uniqueSalesCodes}
                  uniqueKecamatans={uniqueKecamatans}
                  isAdmin={user.role === 'admin'}
                  contactFilter={contactFilter}
                  onContactFilterChange={setContactFilter}
                  onSelectCustomer={setDetailCustomer}
                  onEditCustomer={setEditCustomer}
                  onOpenVa={setVaCustomer}
                  onOpenMetabaseImport={() => setMetabaseImportOpen(true)}
                  onOpenChartDetail={handleOpenChartDetail}
                />
              )}

              {activeSection === 'salesRanking' && (
                <SalesRankingSection allCustomers={customers} />
              )}

              {activeSection === 'customerStatusAnalysis' && (
                <CustomerStatusAnalysis
                  allCustomers={customers}
                  onOpenChartDetail={handleOpenChartDetail}
                />
              )}

              {activeSection === 'kecamatanAnalysis' && (
                <KecamatanAnalysis
                  allCustomers={customers}
                  uniqueSalesCodes={uniqueSalesCodes}
                  onOpenChartDetail={handleOpenChartDetail}
                />
              )}

              {activeSection === 'bundleNameAnalysis' && (
                <BundleNameAnalysis
                  allCustomers={customers}
                  onOpenChartDetail={handleOpenChartDetail}
                />
              )}

              {activeSection === 'modemStatusAnalysis' && (
                <ModemStatusAnalysis
                  allCustomers={customers}
                  onOpenChartDetail={handleOpenChartDetail}
                />
              )}

              {activeSection === 'netSubsAnalysis' && (
                <NetSubsAnalysis
                  allCustomers={customers}
                  uniqueSalesCodes={uniqueSalesCodes}
                  onSelectCustomer={setDetailCustomer}
                  onOpenVa={setVaCustomer}
                />
              )}

              {activeSection === 'dailyNewSubscribersAnalysis' && (
                <DailyNewSubscribersAnalysis
                  allCustomers={customers}
                  onSelectCustomer={setDetailCustomer}
                  onOpenVa={setVaCustomer}
                />
              )}

              {activeSection === 'forecastTerminationAnalysis' && (
                <ForecastTerminationAnalysis
                  allCustomers={customers}
                  onSelectCustomer={setDetailCustomer}
                  onOpenVa={setVaCustomer}
                />
              )}
            </>
          )}

          {/* Quiet Footer Update Timestamp */}
          <footer className="mt-8 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>Dashboard Data Customer · Biznet Branch Lampung Selatan Kalianda</span>
            <span className="font-mono tabular-nums">
              {lastUpdated
                ? `Terakhir diperbarui: ${lastUpdated}`
                : 'Menunggu pembaruan data'}
            </span>
          </footer>
        </main>
      </div>

      {/* Modals */}
      <CustomerDetailModal
        customer={detailCustomer}
        isAdmin={user.role === 'admin'}
        onClose={() => setDetailCustomer(null)}
        onEditCustomer={(c) => {
          setEditCustomer(c);
        }}
        onOpenVa={(c) => {
          setDetailCustomer(null);
          setVaCustomer(c);
        }}
      />

      {user.role === 'admin' && (
        <>
          <CustomerEditModal
            customer={editCustomer}
            authToken={authToken}
            onClose={() => setEditCustomer(null)}
            onSaved={(updatedCustomers, savedKey, fetchedAt) => {
              setCustomers(updatedCustomers);
              setLastUpdated(formatUpdatedTimestamp(fetchedAt));
              const refreshedMatch = updatedCustomers.find((item) => {
                const bp = cleanTextField(item.BUSINESSPARTNERID);
                const ca = cleanTextField(item.CONTRACTACCOUNT);
                const cn = cleanTextField(item.CONTRACTNUMBER);
                if (savedKey.bp && savedKey.ca) return bp === savedKey.bp && ca === savedKey.ca;
                if (savedKey.bp && savedKey.cn) return bp === savedKey.bp && cn === savedKey.cn;
                if (savedKey.ca) return ca === savedKey.ca;
                return false;
              });
              if (refreshedMatch && detailCustomer) {
                setDetailCustomer(refreshedMatch);
              }
            }}
          />

          <MetabaseImportModal
            isOpen={metabaseImportOpen}
            authToken={authToken}
            existingCustomers={customers}
            onClose={() => setMetabaseImportOpen(false)}
            onSyncSuccess={(updatedCustomers, fetchedAt) => {
              setCustomers(updatedCustomers);
              setLastUpdated(formatUpdatedTimestamp(fetchedAt));
            }}
            onFilterMissingContacts={() => {
              setActiveSection('customerOverview');
              setContactFilter('missing_any');
            }}
          />
        </>
      )}

      <VaInvoiceModal customer={vaCustomer} onClose={() => setVaCustomer(null)} />

      <ChartDetailModal
        isOpen={chartModal.open}
        title={chartModal.title}
        customers={chartModal.customers}
        onClose={() => setChartModal({ open: false, title: '', customers: [] })}
        onSelectCustomer={(c) => {
          setDetailCustomer(c);
        }}
        onOpenVa={(c) => {
          setVaCustomer(c);
        }}
      />

      <ChangePasswordModal
        isOpen={changePasswordOpen}
        authToken={authToken}
        userEmail={user.username}
        onClose={() => setChangePasswordOpen(false)}
      />

      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h2
                  id="logout-confirm-title"
                  className="text-base font-bold text-slate-900"
                >
                  Yakin keluar dari aplikasi?
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Jika keluar, Anda harus memasukkan username dan password lagi untuk masuk kembali ke dashboard.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
