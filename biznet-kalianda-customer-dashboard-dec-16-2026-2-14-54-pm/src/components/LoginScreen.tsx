import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';
import type { AccountRole, UserSession } from '../types/customer';

interface LoginScreenProps {
  onLoginSuccess: (token: string, user: UserSession) => void;
}

type LoginStep = 'identify' | 'password' | 'activate';

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [step, setStep] = useState<LoginStep>('identify');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [userRole, setUserRole] = useState<AccountRole>('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckAccount = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) {
      setError('Masukkan username, email, atau Sales Code Anda.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/check-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed }),
      });
      const data = await res.json();

      if (!res.ok || !data.allowed) {
        setError(
          data.error ||
            'Akun tidak terdaftar di dalam script. Hubungi admin branch untuk akses.'
        );
        return;
      }

      setDisplayName(data.displayName || trimmed);
      setUserRole(
        data.role === 'sales' ? 'sales' : data.role === 'netop' ? 'netop' : 'admin'
      );
      setPassword('');
      setConfirmPassword('');
      setStep(data.needsActivation ? 'activate' : 'password');
    } catch {
      setError('Tidak dapat terhubung ke server autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Masukkan password Anda.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 428 && data.needsActivation) {
          setStep('activate');
          setError(data.error || 'Silakan buat password awal akun Anda.');
          return;
        }
        setError(data.error || 'Login gagal. Periksa kembali kredensial Anda.');
        return;
      }

      onLoginSuccess(data.token, data.user);
    } catch {
      setError('Terjadi gangguan jaringan saat mencoba masuk.');
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Gagal mengaktivasi akun.');
        return;
      }

      onLoginSuccess(data.token, data.user);
    } catch {
      setError('Terjadi gangguan jaringan saat mengaktivasi akun.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetToIdentify = () => {
    setStep('identify');
    setPassword('');
    setConfirmPassword('');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {/* Panel Informasi Kiri */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-8 flex flex-col justify-between">
          <div>
            <BrandMark variant="dark" />
            <div className="mt-10">
              <h1 className="text-2xl font-bold tracking-tight text-white leading-snug text-balance">
                Dashboard Operasional & Analitik Pelanggan
              </h1>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Pantau status pelanggan aktif, distribusi kecamatan, tren Net Subscribers,
                peringkat sales, serta cetak invoice Virtual Account dalam satu tempat.
              </p>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 space-y-3 text-xs text-slate-400">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                Login menggunakan email karyawan yang terdaftar oleh Admin. Karyawan mengatur
                dan mengganti password sendiri secara aman.
              </span>
            </div>
            <div className="text-slate-500">
              Branch Lampung Selatan Kalianda · Akses Internal
            </div>
          </div>
        </div>

        {/* Form Login Kanan */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            {step === 'identify' && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Masuk ke Dashboard</h2>
                    <p className="mt-1.5 text-sm text-slate-500">
                      Masukkan email karyawan, username admin, atau Sales Code yang terdaftar.
                    </p>
                  </div>
                  <PWAInstallButton variant="login" />
                </div>

                <form onSubmit={handleCheckAccount} className="mt-6 space-y-5">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Email Karyawan / Username
                    </label>
                    <div className="relative">
                      <input
                        id="login-username"
                        type="text"
                        autoFocus
                        autoComplete="username"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Contoh: nama@gmail.com, netop, atau admin"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0043A8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052CC] focus-visible:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {loading ? 'Memeriksa Akun...' : 'Lanjutkan'}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                  Belum punya akses? Minta Admin mendaftarkan email Anda melalui menu{' '}
                  <span className="font-semibold text-slate-700">Kelola Akun Karyawan</span>.
                </div>
              </>
            )}

            {step === 'password' && (
              <>
                <button
                  type="button"
                  onClick={handleResetToIdentify}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Ganti akun
                </button>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 mb-6">
                  <div className="w-9 h-9 rounded-lg bg-[#0052CC]/10 text-[#0052CC] flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {displayName}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {username} ·{' '}
                      {userRole === 'admin'
                        ? 'Administrator'
                        : userRole === 'netop'
                          ? 'Netop (Operasional)'
                          : 'Sales Representative'}
                    </div>
                  </div>
                </div>

                <h2 className="text-xl font-bold text-slate-900">Masukkan Password</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Verifikasi akses untuk membuka data pelanggan branch.
                </p>

                <form onSubmit={handleLogin} className="mt-5 space-y-5">
                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoFocus
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Masukkan password Anda"
                        className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0043A8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052CC] focus-visible:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4" />
                    {loading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
                  </button>
                </form>
              </>
            )}

            {step === 'activate' && (
              <>
                <button
                  type="button"
                  onClick={handleResetToIdentify}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Ganti akun
                </button>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-sky-50 border border-sky-200 mb-6">
                  <div className="w-9 h-9 rounded-lg bg-[#0052CC] text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {displayName}
                    </div>
                    <div className="text-xs text-slate-600 truncate">
                      {username} · Aktivasi Login Pertama Kali
                    </div>
                  </div>
                </div>

                <h2 className="text-xl font-bold text-slate-900">Buat Password Akun</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Akun Anda terdaftar di script namun belum memiliki password. Buat password
                  untuk mengamankan akun ini.
                </p>

                <form onSubmit={handleActivate} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="activate-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Password Baru (min. 6 karakter)
                    </label>
                    <div className="relative">
                      <input
                        id="activate-password"
                        type={showPassword ? 'text' : 'password'}
                        autoFocus
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Minimal 6 karakter"
                        className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="activate-confirm"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Konfirmasi Password
                    </label>
                    <input
                      id="activate-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Ulangi password baru"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0043A8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052CC] focus-visible:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4" />
                    {loading ? 'Mengaktifkan Akun...' : 'Aktifkan & Masuk'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
