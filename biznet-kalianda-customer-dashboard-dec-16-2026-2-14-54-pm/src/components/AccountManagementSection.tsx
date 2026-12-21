import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import type { AccountRole, AdminAccountInfo } from '../types/customer';
import { formatNumber } from '../utils/customerUtils';

interface AccountManagementSectionProps {
  authToken: string;
  currentUsername: string;
  isAdmin?: boolean;
}

function formatIsoDate(iso: string | null): string {
  if (!iso) return 'Belum pernah';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Belum pernah';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function AccountManagementSection({
  authToken,
  currentUsername,
  isAdmin = true,
}: AccountManagementSectionProps) {
  const [accounts, setAccounts] = useState<AdminAccountInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form tambah karyawan / user
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AccountRole>('sales');
  const [salesCode, setSalesCode] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/accounts', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat daftar akun karyawan.');
      }
      setAccounts(data.accounts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar akun.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const stats = useMemo(() => {
    const total = accounts.length;
    const activated = accounts.filter((a) => a.activated).length;
    const pending = accounts.filter((a) => !a.activated && a.active).length;
    const disabled = accounts.filter((a) => !a.active).length;
    return { total, activated, pending, disabled };
  }, [accounts]);

  const handleAddAccount = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          email: email.trim(),
          displayName: displayName.trim(),
          role,
          salesCode: salesCode.trim() || undefined,
          initialPassword: initialPassword.trim() ? initialPassword : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menambahkan akun karyawan.');
        return;
      }

      const hadInitialPassword = Boolean(initialPassword.trim());
      setEmail('');
      setDisplayName('');
      setSalesCode('');
      setInitialPassword('');
      setRole('sales');
      setFeedback(
        hadInitialPassword
          ? `Akun ${data.account.username} berhasil didaftarkan dan langsung aktif dengan password awal.`
          : `Akun ${data.account.username} berhasil didaftarkan. Pengguna dapat langsung login dan mengatur passwordnya sendiri.`
      );
      await fetchAccounts();
    } catch {
      setError('Terjadi gangguan jaringan saat menambahkan akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (acc: AdminAccountInfo) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/accounts/${encodeURIComponent(acc.username)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ active: !acc.active }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui status akun.');
        return;
      }
      setAccounts(data.accounts || []);
      setFeedback(
        `Akses untuk ${acc.username} ${!acc.active ? 'diaktifkan kembali' : 'dinonaktifkan'}.`
      );
    } catch {
      setError('Gagal memperbarui status akun.');
    }
  };

  const handleResetPassword = async (acc: AdminAccountInfo) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/accounts/${encodeURIComponent(acc.username)}/reset-password`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mereset password akun.');
        return;
      }
      setAccounts(data.accounts || []);
      setFeedback(
        `Password untuk ${acc.username} berhasil direset. Karyawan dapat membuat password baru sendiri saat login berikutnya.`
      );
    } catch {
      setError('Gagal mereset password akun.');
    }
  };

  const handleDeleteAccount = async (acc: AdminAccountInfo) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/accounts/${encodeURIComponent(acc.username)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menghapus akun.');
        return;
      }
      setAccounts(data.accounts || []);
      setFeedback(`Akun ${acc.username} telah dihapus dari daftar akses.`);
    } catch {
      setError('Gagal menghapus akun.');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Ringkas Akun */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Akun Terdaftar</span>
            <Users className="w-4 h-4 text-[#0052CC]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumber(stats.total)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Sudah Aktivasi Password</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatNumber(stats.activated)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Menunggu Aktivasi Karyawan</span>
            <KeyRound className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {formatNumber(stats.pending)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Akun Nonaktif</span>
            <UserX className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-700">
            {formatNumber(stats.disabled)}
          </div>
        </div>
      </div>

      {/* Form Tambah Akun (Khusus Admin) */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftarkan Akun / Karyawan Baru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Masukkan email atau username (mis. netop), pilih peran, lalu isi password awal
                jika ingin langsung aktif atau kosongkan agar pengguna mengatur sendiri.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddAccount} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email / Username
              </label>
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@gmail.com atau netop"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Netop Branch"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Peran
              </label>
              <select
                value={role}
                onChange={(e) => {
                  const val = e.target.value;
                  setRole(val === 'admin' ? 'admin' : val === 'netop' ? 'netop' : 'sales');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              >
                <option value="sales">Sales</option>
                <option value="netop">Netop</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sales Code
              </label>
              <input
                type="text"
                value={salesCode}
                onChange={(e) => setSalesCode(e.target.value)}
                placeholder="2006xx"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password Awal (Opsional)
              </label>
              <input
                type="password"
                value={initialPassword}
                onChange={(e) => setInitialPassword(e.target.value)}
                placeholder="Min. 6 karakter"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>

            <div className="lg:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0052CC] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0043A8] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                {submitting ? 'Menambah...' : 'Tambah Akun'}
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {feedback && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {feedback}
            </div>
          )}
        </div>
      )}

      {/* Tabel Monitoring Akun Karyawan */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar & Status Akun Karyawan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Password terenkripsi satu arah sehingga Admin hanya memantau status aktivasi,
              login terakhir, atau melakukan reset agar karyawan membuat password baru.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAccounts}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Email / Username
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Nama & Peran
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Status Password
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Login Terakhir
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                  Akses
                </th>
                {isAdmin && (
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                    Tindakan Admin
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading && accounts.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="px-4 py-8 text-center text-slate-500">
                    Memuat daftar akun...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="px-4 py-8 text-center text-slate-500">
                    Belum ada akun terdaftar.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => {
                  const isSelf =
                    acc.username.toLowerCase() === currentUsername.toLowerCase();

                  return (
                    <tr key={acc.username} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-900 whitespace-nowrap">
                        {acc.username}
                        {isSelf && (
                          <span className="ml-2 text-[#0052CC] font-sans font-semibold">
                            (Anda)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {acc.displayName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {acc.role === 'admin'
                            ? 'Admin'
                            : acc.role === 'netop'
                              ? 'Netop'
                              : 'Sales'}
                          {acc.salesCode ? ` · Kode ${acc.salesCode}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {acc.activated ? (
                          <div>
                            <div className="text-xs font-semibold text-emerald-700">
                              Sudah Diatur Karyawan
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              Diubah: {formatIsoDate(acc.passwordUpdatedAt)}
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs font-semibold text-amber-700">
                            Belum Aktivasi (Atur saat login)
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatIsoDate(acc.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            acc.active ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {acc.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleResetPassword(acc)}
                              disabled={!acc.activated}
                              title="Reset password agar karyawan dapat membuat password baru sendiri"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:border-[#0052CC] hover:text-[#0052CC] disabled:opacity-40 text-xs font-semibold cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              Reset PW
                            </button>

                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(acc)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                                  acc.active
                                    ? 'border-amber-300 bg-white text-amber-700 hover:bg-amber-50'
                                    : 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                {acc.active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            )}

                            {!isSelf && acc.source === 'admin' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteAccount(acc)}
                                title="Hapus akun karyawan"
                                className="p-1.5 rounded-md border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                                aria-label={`Hapus akun ${acc.username}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
