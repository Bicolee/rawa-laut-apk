import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import type { CustomerRecord } from '../types/customer';
import {
  buildWhatsAppInvoiceMessage,
  buildWhatsAppInvoiceUrl,
  readStoredTariffMode,
  type PaymentPricingOptions,
  type WhatsAppTarget,
} from '../utils/customerUtils';

const WA_TARGET_STORAGE_KEY = 'biznet_wa_target_mode';

function readStoredWaTarget(): WhatsAppTarget {
  try {
    const saved = localStorage.getItem(WA_TARGET_STORAGE_KEY);
    if (saved === 'business' || saved === 'web' || saved === 'default') {
      return saved;
    }
  } catch {
    // ignore storage access issues
  }
  return 'business';
}

interface WhatsAppActionGroupProps {
  customer: CustomerRecord;
  compact?: boolean;
  pricingOptions?: PaymentPricingOptions;
}

export function WhatsAppActionGroup({
  customer,
  compact = false,
  pricingOptions,
}: WhatsAppActionGroupProps) {
  const [target, setTarget] = useState<WhatsAppTarget>(readStoredWaTarget);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const effectiveOptions: PaymentPricingOptions = {
    tariffMode: pricingOptions?.tariffMode ?? readStoredTariffMode(),
    customerSegment: pricingOptions?.customerSegment ?? 'auto',
    contractStartDate: pricingOptions?.contractStartDate ?? customer.CONTRACTSTARTDATE,
  };

  const whatsappUrl = buildWhatsAppInvoiceUrl(customer, target, effectiveOptions);
  if (!whatsappUrl) return null;

  const handleTargetChange = (nextTarget: WhatsAppTarget) => {
    setTarget(nextTarget);
    try {
      localStorage.setItem(WA_TARGET_STORAGE_KEY, nextTarget);
    } catch {
      // ignore storage errors
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(
        buildWhatsAppInvoiceMessage(customer, effectiveOptions)
      );
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const controlHeight = compact ? 'py-2 text-xs' : 'py-2 text-sm';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-emerald-600 text-emerald-700 bg-white hover:bg-emerald-50 font-semibold transition-colors whitespace-nowrap ${controlHeight}`}
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        {compact ? 'Kirim WA' : 'Kirim Tagihan ke WhatsApp'}
      </a>

      <select
        aria-label="Pilih aplikasi WhatsApp tujuan"
        value={target}
        onChange={(e) => handleTargetChange(e.target.value as WhatsAppTarget)}
        title="Pilih target WhatsApp (WA Business di Android / WhatsApp Web di PC / Default HP)"
        className={`rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 font-medium focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 cursor-pointer ${controlHeight}`}
      >
        <option value="business">WA Business</option>
        <option value="web">WhatsApp Web</option>
        <option value="default">WA Default HP</option>
      </select>

      <button
        type="button"
        onClick={handleCopyMessage}
        title="Salin teks pesan tagihan"
        className={`inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-medium transition-colors cursor-pointer whitespace-nowrap ${controlHeight}`}
      >
        {copiedMsg ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            Tersalin
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5 text-slate-500" />
            Salin Teks
          </>
        )}
      </button>
    </div>
  );
}
