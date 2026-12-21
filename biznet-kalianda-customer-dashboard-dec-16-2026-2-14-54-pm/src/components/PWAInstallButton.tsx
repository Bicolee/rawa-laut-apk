import { useState } from 'react';
import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'sidebar' | 'login';
}

export function PWAInstallButton({ variant = 'topbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '/';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 hover:text-white text-xs font-semibold transition-colors cursor-pointer'
      : variant === 'login'
        ? 'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap'
        : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0';

  const label = isInstallable
    ? 'Install Aplikasi'
    : isIOS
      ? 'Pintasan iOS'
      : 'Install / Pintasan';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#0052CC]/10 text-[#0052CC] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {isIOS
                    ? 'Buat Pintasan Aplikasi di iPhone / iPad'
                    : 'Install Aplikasi & Pintasan Layar Utama'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Tutup panduan instalasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-slate-600 leading-relaxed">
              {isInIframe && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900 space-y-2">
                  <div className="font-semibold">
                    Buka halaman langsung di tab browser agar tombol install aktif:
                  </div>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0052CC] text-white font-semibold hover:bg-[#0043A8] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka di Tab Browser
                  </a>
                </div>
              )}

              {isIOS ? (
                <ol className="space-y-2.5 text-xs sm:text-sm list-decimal list-inside">
                  <li>
                    Buka dashboard ini menggunakan browser <strong>Safari</strong> di
                    iPhone/iPad Anda.
                  </li>
                  <li>
                    Ketuk ikon{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)
                    </span>{' '}
                    di toolbar Safari.
                  </li>
                  <li>
                    Gulir ke bawah dan pilih{' '}
                    <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>, lalu
                    ketuk <strong>Tambah</strong>.
                  </li>
                </ol>
              ) : (
                <div className="space-y-3 text-xs sm:text-sm">
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      Android (Google Chrome):
                    </div>
                    <p>
                      Ketuk menu <strong>⋮</strong> di pojok kanan atas Chrome, lalu pilih{' '}
                      <strong>Install aplikasi</strong> atau{' '}
                      <strong>Tambahkan ke layar utama</strong>. Aplikasi akan terpasang
                      sebagai pintasan layar penuh layaknya aplikasi Android.
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      iPhone / iPad (Safari):
                    </div>
                    <p>
                      Buka di Safari, ketuk ikon <strong>Bagikan (Share)</strong>, lalu
                      pilih <strong>Tambah ke Layar Utama</strong>.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 rounded-lg bg-[#0052CC] text-white hover:bg-[#0043A8] text-xs font-semibold transition-colors cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
