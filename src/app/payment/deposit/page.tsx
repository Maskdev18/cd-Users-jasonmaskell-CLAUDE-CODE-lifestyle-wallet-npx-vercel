'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { generateDepositReference, SAFEGUARDING_DISCLAIMER } from '@/lib/greengage';
import type { WalletUser, Currency } from '@/types/wallet';

export default function DepositPage() {
  const router = useRouter();
  const [user, setUser]           = useState<WalletUser | null>(null);
  const [currency, setCurrency]   = useState<Currency>('GBP');
  const [instructions, setInstr]  = useState<Record<string, string>>({});
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    fetch('/api/wallet/me')
      .then((r) => r.json())
      .then((d) => { setUser(d.user); setCurrency(d.user.preferredCurrency); })
      .catch(() => router.push('/'))
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    if (!user) return;
    fetch(`/api/wallet/deposit/instructions?currency=${currency}`)
      .then((r) => r.json())
      .then((d) => setInstr(d.instructions ?? {}))
      .catch(console.error);
  }, [user, currency]);

  const copy = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };

  if (loading || !user) return (
    <div className="app-shell min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
    </div>
  );

  const ref = generateDepositReference(user.id);

  return (
    <div className="app-shell min-h-screen pb-8">
      {/* Header */}
      <div className="page-header flex items-center gap-3">
        <button onClick={() => router.back()}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-white/20">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M11 13L7 9L11 5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <h1 className="text-xl font-bold text-white">Add Money</h1>
      </div>

      <div className="px-5 mt-5 space-y-4">

        {/* Currency selector */}
        <div className="surface flex p-1 gap-1">
          {(['GBP', 'EUR'] as Currency[]).map((c) => (
            <button key={c} onClick={() => setCurrency(c)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                currency === c ? 'bg-brand-500 text-white shadow-btn' : 'text-gray-500'
              }`}>
              {c === 'GBP' ? '🇬🇧 GBP — Faster Payments' : '🇪🇺 EUR — SEPA Transfer'}
            </button>
          ))}
        </div>

        {/* Bank details */}
        <div className="surface p-5 space-y-4">
          <div>
            <h2 className="font-semibold text-gray-900 mb-0.5">
              Send {currency === 'GBP' ? '£' : '€'} to this account
            </h2>
            <p className="text-xs text-gray-400">
              {currency === 'GBP'
                ? 'Funds arrive within minutes via Faster Payments'
                : 'Funds arrive within 1 business day via SEPA'}
            </p>
          </div>

          {currency === 'GBP' && (
            <div className="space-y-2">
              <DetailRow label="Account Name"   value={instructions.accountName   ?? 'lifestyle.money GBP'} onCopy={copy} />
              <DetailRow label="Sort Code"      value={instructions.sortCode      ?? 'Contact support'}     onCopy={copy} />
              <DetailRow label="Account Number" value={instructions.accountNumber ?? 'Contact support'}     onCopy={copy} />
            </div>
          )}

          {currency === 'EUR' && (
            <div className="space-y-2">
              <DetailRow label="Account Name" value={instructions.accountName ?? 'lifestyle.money EUR'} onCopy={copy} />
              <DetailRow label="IBAN"         value={instructions.iban  ?? 'Contact support'}          onCopy={copy} />
              <DetailRow label="BIC / SWIFT"  value={instructions.bic   ?? 'Contact support'}          onCopy={copy} />
            </div>
          )}

          {/* Reference */}
          <div className="rounded-xl p-4" style={{ background: 'rgba(245,166,35,0.08)', border: '1.5px solid rgba(245,166,35,0.3)' }}>
            <p className="text-xs font-semibold text-amber-700 mb-2">
              ⚠️ IMPORTANT — Use this reference exactly
            </p>
            <div className="flex items-center justify-between">
              <span className="font-mono text-lg font-bold text-amber-600 tracking-widest">{ref}</span>
              <button onClick={() => copy(ref, 'Reference')}
                className="text-xs text-amber-600 font-semibold px-3 py-1 rounded-lg bg-amber-100">
                Copy
              </button>
            </div>
            <p className="text-xs text-amber-600/70 mt-2">
              Without this reference, your deposit cannot be matched to your wallet.
            </p>
          </div>
        </div>

        {/* Limits */}
        <div className="surface p-4 space-y-2">
          <h3 className="text-sm font-semibold text-gray-900">Deposit limits</h3>
          {[
            { label: 'Minimum deposit', value: currency === 'GBP' ? '£10.00' : '€10.00' },
            { label: 'Daily limit',     value: currency === 'GBP' ? '£50,000' : '€50,000' },
            { label: 'Processing time', value: currency === 'GBP' ? 'Instant (Faster Payments)' : '1 business day (SEPA)' },
            { label: 'Fee',             value: 'Free' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm py-1 border-b border-gray-50 last:border-0">
              <span className="text-gray-400">{label}</span>
              <span className="font-medium text-gray-900">{value}</span>
            </div>
          ))}
        </div>

        {/* Safeguarding */}
        <div className="surface p-4 flex items-start gap-3">
          <span className="text-xl mt-0.5">🔒</span>
          <p className="text-xs text-gray-400 leading-relaxed">{SAFEGUARDING_DISCLAIMER}</p>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, onCopy }: {
  label: string; value: string; onCopy: (v: string, l: string) => void;
}) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
      <span className="text-xs text-gray-400 w-32 flex-shrink-0">{label}</span>
      <div className="flex items-center gap-2 flex-1 justify-end">
        <span className="font-mono text-sm text-gray-900 truncate">{value}</span>
        <button onClick={() => onCopy(value, label)}
          className="text-xs text-brand-500 font-semibold flex-shrink-0 px-2 py-0.5 rounded bg-brand-50">
          Copy
        </button>
      </div>
    </div>
  );
}
