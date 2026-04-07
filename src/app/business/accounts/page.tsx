'use client';

import { useState, useEffect } from 'react';
import { Copy, CheckCheck, RefreshCw, Building2, Info } from 'lucide-react';

interface Account {
  currency: string;
  display: string;
  balance: number;
  type: string;
  accountNumber?: string;
  sortCode?: string;
  iban?: string;
  bic?: string;
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0">
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-sm font-mono font-medium text-slate-900">{value}</p>
      </div>
      <button
        onClick={copy}
        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0"
      >
        {copied ? <CheckCheck size={15} className="text-green-500" /> : <Copy size={15} />}
      </button>
    </div>
  );
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/business/accounts')
      .then((r) => r.json())
      .then((d) => setAccounts(d.accounts || []))
      .finally(() => setLoading(false));
  }, []);

  const gbp = accounts.find((a) => a.currency === 'GBP');
  const eur = accounts.find((a) => a.currency === 'EUR');

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Business Accounts</h1>
        <p className="text-slate-500 text-sm mt-0.5">Your account details and current balances</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <RefreshCw size={24} className="animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* GBP Account */}
          {gbp && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-800 p-5 text-white">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="opacity-70" />
                    <p className="text-sm opacity-80">{gbp.type}</p>
                  </div>
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">GBP</span>
                </div>
                <p className="text-3xl font-bold">{gbp.display}</p>
                <p className="text-xs opacity-60 mt-1">Available balance</p>
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Account Details</p>
                {gbp.accountNumber && <CopyField label="Account Number" value={gbp.accountNumber} />}
                {gbp.sortCode && <CopyField label="Sort Code" value={gbp.sortCode} />}
                <CopyField label="Currency" value="GBP — British Pound Sterling" />
              </div>
              <div className="px-5 pb-5">
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 flex items-start gap-2">
                  <Info size={14} className="text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-800">
                    To deposit: send a Faster Payment to the account above. Funds are held in segregated accounts with Greengage (Modulr FS Limited, FCA authorised).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* EUR Account */}
          {eur && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-amber-500 to-orange-600 p-5 text-white">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="opacity-70" />
                    <p className="text-sm opacity-80">{eur.type}</p>
                  </div>
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">EUR</span>
                </div>
                <p className="text-3xl font-bold">{eur.display}</p>
                <p className="text-xs opacity-60 mt-1">Available balance</p>
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Account Details</p>
                {eur.iban && <CopyField label="IBAN" value={eur.iban} />}
                {eur.bic && <CopyField label="BIC / SWIFT" value={eur.bic} />}
                <CopyField label="Currency" value="EUR — Euro" />
              </div>
              <div className="px-5 pb-5">
                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 flex items-start gap-2">
                  <Info size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">
                    To deposit: send a SEPA Credit Transfer to the IBAN above. Include your business reference in the payment details.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Important notices */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Important Information</p>
            <ul className="space-y-2">
              {[
                'Funds are held in segregated accounts and are not FSCS protected.',
                'All payments over the single threshold require wallet owner approval.',
                'Multi-payment batches (bulk uploads) always require approval regardless of amount.',
                'Approval requests expire after 24 hours. A new batch will need to be submitted if expired.',
                'Transaction limits: £/€10,000 per payment, 500 payments per batch.',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-500">
                  <span className="w-1 h-1 bg-slate-400 rounded-full flex-shrink-0 mt-1.5" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
