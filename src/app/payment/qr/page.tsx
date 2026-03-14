'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import { buildStaticReceiveQr, buildDynamicPaymentQr, buildQrPayload, formatQrAmount } from '@/lib/qr';
import type { Currency, WalletUser } from '@/types/wallet';

type QrMode = 'receive' | 'request';

export default function QrPaymentPage() {
  const router = useRouter();
  const [user, setUser]         = useState<WalletUser | null>(null);
  const [mode, setMode]         = useState<QrMode>('receive');
  const [currency, setCurrency] = useState<Currency>('GBP');
  const [amount, setAmount]     = useState('');
  const [description, setDesc]  = useState('');
  const [qrValue, setQrValue]   = useState('');
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    fetch('/api/wallet/me')
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user);
        setCurrency(d.user.preferredCurrency);
        const qr = buildStaticReceiveQr(d.user.id, d.user.preferredCurrency);
        setQrValue(buildQrPayload(qr));
      })
      .catch(() => router.push('/'))
      .finally(() => setLoading(false));
  }, [router]);

  const generateDynamic = () => {
    if (!user) return;
    const pence = Math.round(parseFloat(amount) * 100);
    if (isNaN(pence) || pence <= 0) { toast.error('Enter a valid amount'); return; }
    const qr = buildDynamicPaymentQr(user.id, pence, currency, description || undefined);
    setQrValue(buildQrPayload(qr));
    toast.success(`QR generated for ${formatQrAmount(pence, currency)}`);
  };

  if (loading || !user) return (
    <div className="app-shell min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
    </div>
  );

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
        <h1 className="text-xl font-bold text-white">QR Payment</h1>
      </div>

      <div className="px-5 mt-5 space-y-4">
        {/* Mode tabs */}
        <div className="surface flex p-1 gap-1">
          {(['receive', 'request'] as QrMode[]).map((m) => (
            <button key={m} onClick={() => {
              setMode(m);
              if (m === 'receive') {
                const qr = buildStaticReceiveQr(user.id, user.preferredCurrency);
                setQrValue(buildQrPayload(qr));
              }
            }}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                mode === m ? 'bg-brand-500 text-white' : 'text-gray-500'
              }`}>
              {m === 'receive' ? '↓ Receive' : '↑ Request Amount'}
            </button>
          ))}
        </div>

        {/* Request form */}
        {mode === 'request' && (
          <div className="surface p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount</label>
                <input type="number" min="0.01" step="0.01" placeholder="0.00"
                  value={amount} onChange={(e) => setAmount(e.target.value)}
                  className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Currency</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="input-field">
                  <option value="GBP">£ GBP</option>
                  <option value="EUR">€ EUR</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Description (optional)</label>
              <input type="text" placeholder="e.g. Dinner payment" maxLength={80}
                value={description} onChange={(e) => setDesc(e.target.value)}
                className="input-field" />
            </div>
            <button onClick={generateDynamic} className="btn-primary">Generate QR Code</button>
          </div>
        )}

        {/* QR Display */}
        {qrValue && (
          <div className="surface p-6 flex flex-col items-center gap-5">
            <div className="bg-white rounded-2xl p-4 shadow-card-lg">
              <QRCodeSVG value={qrValue} size={200} level="H" includeMargin={false} />
            </div>

            <div className="text-center">
              {mode === 'receive' ? (
                <>
                  <p className="font-semibold text-gray-900">Scan to pay {user.firstName}</p>
                  <p className="text-gray-400 text-xs mt-1">Accepts {currency} · No expiry</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-gray-900">
                    {amount ? formatQrAmount(Math.round(parseFloat(amount) * 100), currency) : 'Payment Request'}
                  </p>
                  <p className="text-gray-400 text-xs mt-1">Expires in 15 minutes</p>
                </>
              )}
            </div>

            <div className="flex gap-3 w-full">
              <button
                onClick={() => { navigator.clipboard.writeText(qrValue); toast.success('Copied'); }}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 flex items-center justify-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M3 11V3a1 1 0 011-1h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                Copy
              </button>
              <button
                onClick={() => {
                  if (navigator.share) navigator.share({ title: 'lifestyle.money payment', text: qrValue });
                  else toast('Share not available', { icon: 'ℹ️' });
                }}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 flex items-center justify-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 3l3 3-3 3M13 6H7a4 4 0 000 8h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Share
              </button>
            </div>
          </div>
        )}

        {/* Instruction */}
        <div className="surface p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <rect x="2" y="2" width="6" height="6" rx="1" stroke="#F5A623" strokeWidth="1.4"/>
              <rect x="10" y="2" width="6" height="6" rx="1" stroke="#F5A623" strokeWidth="1.4"/>
              <rect x="2" y="10" width="6" height="6" rx="1" stroke="#F5A623" strokeWidth="1.4"/>
              <path d="M10 10h2v2h-2zM14 10v2M12 14h2v2h2" stroke="#F5A623" strokeWidth="1.3" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">Scan with any camera</p>
            <p className="text-xs text-gray-400 mt-0.5">
              The payer scans this code to send money instantly to your wallet.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
