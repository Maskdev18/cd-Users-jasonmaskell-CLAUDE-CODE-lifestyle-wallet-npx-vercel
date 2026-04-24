'use client';

import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Download, RefreshCw, ToggleLeft, ToggleRight, DollarSign } from 'lucide-react';
import Link from 'next/link';

interface PaymentInfo {
  businessName: string;
  accountIds: Record<string, string>;
  currencies: string[];
}

function buildQRValue(info: PaymentInfo, currency: string, amount: string, ref: string) {
  const accountId = info.accountIds[currency] || '';
  const params = new URLSearchParams({
    to: accountId,
    name: info.businessName,
    currency,
  });
  const minor = Math.round(parseFloat(amount || '0') * 100);
  if (minor > 0) params.set('amount', String(minor));
  if (ref.trim()) params.set('ref', ref.trim());
  return `lifestyle://pay?${params.toString()}`;
}

export default function GenerateQRPage() {
  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState<string>('GBP');
  const [dynamic, setDynamic] = useState(false);
  const [amount, setAmount] = useState('');
  const [ref, setRef] = useState('');
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    fetch('/api/business/pos/payment-info')
      .then((r) => r.json())
      .then((d) => {
        setInfo(d);
        if (d.currencies?.length) setCurrency(d.currencies[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  function downloadQR() {
    const svg = document.querySelector('#pos-qr svg') as SVGSVGElement | null;
    if (!svg) return;
    const canvas = document.createElement('canvas');
    const size = 512;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = new Image();
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${info?.businessName ?? 'payment'}-qr.png`;
      a.click();
    };
    img.src = url;
  }

  const sym = currency === 'GBP' ? '£' : '€';
  const qrValue = info ? buildQRValue(info, currency, amount, ref) : '';
  const amountMinor = Math.round(parseFloat(amount || '0') * 100);
  const amountValid = !dynamic || (amountMinor > 0 && amountMinor <= 1_000_000_00);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw size={20} className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (!info) {
    return (
      <div className="text-center py-16 text-slate-500 text-sm">
        Failed to load account info.
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/business/pos" className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft size={18} className="text-slate-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Payment QR Code</h1>
          <p className="text-xs text-slate-500">Customers scan this to pay you</p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        {/* Currency */}
        {info.currencies.length > 1 && (
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Currency</label>
            <div className="flex gap-2">
              {info.currencies.map((c) => (
                <button
                  key={c}
                  onClick={() => setCurrency(c)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    currency === c
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Static / Dynamic toggle */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-800">Dynamic amount</p>
            <p className="text-xs text-slate-500">Embed a specific amount in the QR</p>
          </div>
          <button
            onClick={() => { setDynamic((d) => !d); setAmount(''); setRef(''); }}
            className="text-amber-500"
          >
            {dynamic ? <ToggleRight size={28} /> : <ToggleLeft size={28} className="text-slate-400" />}
          </button>
        </div>

        {/* Amount + ref inputs */}
        {dynamic && (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1.5 block">Amount</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">{sym}</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-7 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1.5 block">Reference (optional)</label>
              <input
                type="text"
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                placeholder="e.g. Table 4, Invoice #001"
                maxLength={50}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* QR display */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div id="pos-qr" className="flex justify-center mb-4">
          {amountValid ? (
            <div className="p-3 rounded-2xl bg-white shadow-md border border-slate-100">
              <QRCodeSVG
                value={qrValue}
                size={240}
                level="H"
                includeMargin
                imageSettings={{
                  src: '/logo-icon.png',
                  x: undefined,
                  y: undefined,
                  height: 40,
                  width: 40,
                  excavate: true,
                }}
              />
            </div>
          ) : (
            <div className="w-[240px] h-[240px] rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center">
              <div className="text-center px-4">
                <DollarSign size={24} className="text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Enter a valid amount to generate the QR</p>
              </div>
            </div>
          )}
        </div>

        {/* Business label */}
        <div className="text-center mb-4">
          <p className="font-bold text-slate-900">{info.businessName}</p>
          {dynamic && amountMinor > 0 && (
            <p className="text-lg font-bold text-amber-600 mt-0.5">
              {sym}{(amountMinor / 100).toFixed(2)}
              {ref && <span className="text-sm font-normal text-slate-500 ml-2">· {ref}</span>}
            </p>
          )}
          {!dynamic && (
            <p className="text-xs text-slate-400 mt-1">Customer enters the amount</p>
          )}
        </div>

        {/* Instructions */}
        <p className="text-center text-xs text-slate-400 mb-4">
          Print and display at your till, or show on screen for customers to scan.
        </p>

        {/* Download */}
        <button
          onClick={downloadQR}
          disabled={!amountValid}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download size={15} />
          Download PNG
        </button>
      </div>

      {/* QR data (dev info) */}
      <details className="bg-slate-50 rounded-xl border border-slate-200 p-3">
        <summary className="text-xs text-slate-500 cursor-pointer">QR content (for developers)</summary>
        <code className="text-[11px] text-slate-600 break-all block mt-2">{qrValue}</code>
      </details>
    </div>
  );
}
