import { useState } from 'react';

interface BrandMarkProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

const BIZNET_LOGO_SRC = '/assets/aistudio/logo-biznet-blue-trans__1__0d292a58.png';

export function BrandMark({ variant = 'dark', compact = false }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);
  const subColor = variant === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const fallbackColor = variant === 'dark' ? 'text-white' : 'text-[#001C54]';

  return (
    <div className="flex flex-col items-start gap-1.5 select-none">
      <div
        className={
          variant === 'dark'
            ? 'inline-flex items-center rounded-lg bg-white px-2.5 py-1 shadow-xs'
            : 'inline-flex items-center'
        }
      >
        {!imgError ? (
          <img
            src={BIZNET_LOGO_SRC}
            alt="Biznet"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={
              variant === 'dark'
                ? 'h-8 w-auto object-contain'
                : 'h-10 w-auto object-contain'
            }
          />
        ) : (
          <span
            className={`text-lg font-extrabold tracking-tight ${
              variant === 'dark' ? 'text-[#001C54]' : fallbackColor
            }`}
          >
            Biznet
          </span>
        )}
      </div>

      {!compact && (
        <div className={`text-xs font-medium tracking-tight ${subColor}`}>
          Branch Kalianda · Lampung Selatan
        </div>
      )}
    </div>
  );
}
