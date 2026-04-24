'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Camera, CameraOff, CheckCircle2, XCircle, Clock, Loader2, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

type ScanState = 'idle' | 'scanning' | 'scanned' | 'charging' | 'sent' | 'error';

interface ScannedCustomer {
  walletId: string;
  name: string;
}

interface Charge {
  id: string;
  status: string;
  amount: number;
  currency: string;
  customerName: string;
}

function parseWalletQR(raw: string): ScannedCustomer | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'lifestyle:') return null;
    if (url.hostname !== 'wallet' && url.pathname !== '//wallet') {
      // try generic format: lifestyle://wallet?userId=...
      if (!raw.includes('lifestyle://wallet')) return null;
    }
    const params = url.searchParams;
    const userId = params.get('userId') || params.get('id');
    const name = params.get('name') || 'Customer';
    if (!userId) return null;
    return { walletId: userId, name };
  } catch {
    // fallback: try to extract from plain lifestyle://wallet?userId= string
    const m = raw.match(/lifestyle:\/\/wallet\?.*userId=([^&]+)/);
    if (m) {
      const params = new URLSearchParams(raw.split('?')[1]);
      return { walletId: m[1], name: params.get('name') || 'Customer' };
    }
    return null;
  }
}

const STATUS_UI: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  pending_customer: { label: 'Waiting for customer approval…', icon: Clock, color: 'text-amber-600' },
  completed: { label: 'Payment approved!', icon: CheckCircle2, color: 'text-green-600' },
  declined: { label: 'Customer declined', icon: XCircle, color: 'text-red-600' },
  expired: { label: 'Request expired', icon: AlertTriangle, color: 'text-slate-500' },
  failed: { label: 'Payment failed', icon: XCircle, color: 'text-red-600' },
};

export default function ScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<BarcodeDetector | null>(null);
  const rafRef = useRef<number>(0);

  const [state, setState] = useState<ScanState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [customer, setCustomer] = useState<ScannedCustomer | null>(null);
  const [currency, setCurrency] = useState<'GBP' | 'EUR'>('GBP');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [charge, setCharge] = useState<Charge | null>(null);
  const [chargeStatus, setChargeStatus] = useState<string>('');
  const [submitError, setSubmitError] = useState('');

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  async function startCamera() {
    setCameraError(null);
    setState('scanning');

    // Check BarcodeDetector support
    if (!('BarcodeDetector' in window)) {
      setCameraError('QR scanning requires a supported browser (Chrome, Edge, or Safari 17.4+). Please use one of those browsers.');
      setState('idle');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      detectorRef.current = new BarcodeDetector({ formats: ['qr_code'] });
      scanFrame();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setCameraError(msg.includes('Permission') || msg.includes('denied')
        ? 'Camera access was denied. Please allow camera access in your browser settings and try again.'
        : 'Could not access camera. Make sure no other app is using it.');
      setState('idle');
    }
  }

  function scanFrame() {
    if (!videoRef.current || !detectorRef.current || !streamRef.current) return;
    const video = videoRef.current;
    if (video.readyState < 2) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    detectorRef.current.detect(video).then((barcodes) => {
      if (barcodes.length > 0) {
        const raw = barcodes[0].rawValue;
        const parsed = parseWalletQR(raw);
        stopCamera();
        if (parsed) {
          setCustomer(parsed);
          setState('scanned');
        } else {
          setCameraError('This QR code is not a Lifestyle Money wallet QR. Ask the customer to open their wallet and show their payment QR.');
          setState('idle');
        }
      } else {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    }).catch(() => {
      rafRef.current = requestAnimationFrame(scanFrame);
    });
  }

  async function submitCharge() {
    if (!customer) return;
    const amountMinor = Math.round(parseFloat(amount) * 100);
    if (!amount || amountMinor <= 0) { setSubmitError('Enter a valid amount'); return; }
    setSubmitError('');
    setState('charging');

    try {
      const res = await fetch('/api/business/pos/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerWalletId: customer.walletId,
          customerName: customer.name,
          amount: amountMinor,
          currency,
          reference,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create charge');
      setCharge(data.charge);
      setChargeStatus(data.charge.status);
      setState('sent');
      pollCharge(data.charge.id);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to send charge');
      setState('scanned');
    }
  }

  function pollCharge(id: string) {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/business/pos/charge/${id}`);
        const data = await res.json();
        const s = data.charge?.status;
        setChargeStatus(s);
        if (s !== 'pending_customer') clearInterval(interval);
      } catch {}
    }, 3000);

    // stop after 6 min
    setTimeout(() => clearInterval(interval), 6 * 60 * 1000);
  }

  function reset() {
    stopCamera();
    setState('idle');
    setCustomer(null);
    setCharge(null);
    setChargeStatus('');
    setAmount('');
    setReference('');
    setNote('');
    setSubmitError('');
    setCameraError(null);
  }

  const sym = currency === 'GBP' ? '£' : '€';
  const statusUi = chargeStatus ? STATUS_UI[chargeStatus] : null;

  return (
    <div className="max-w-lg mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/business/pos" className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft size={18} className="text-slate-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Scan Customer QR</h1>
          <p className="text-xs text-slate-500">Scan wallet QR → enter amount → send request</p>
        </div>
      </div>

      {/* IDLE — start scanning */}
      {state === 'idle' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto">
            <Camera size={28} className="text-indigo-500" />
          </div>
          <div>
            <p className="font-semibold text-slate-900 mb-1">Ready to scan</p>
            <p className="text-xs text-slate-500">Ask the customer to open their Lifestyle Money wallet and show their payment QR code.</p>
          </div>
          {cameraError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 text-left">
              {cameraError}
            </div>
          )}
          <button
            onClick={startCamera}
            className="w-full py-3 rounded-xl bg-indigo-500 text-white font-semibold text-sm hover:bg-indigo-600 transition-colors flex items-center justify-center gap-2"
          >
            <Camera size={16} />
            Start Camera
          </button>
        </div>
      )}

      {/* SCANNING — camera live */}
      {state === 'scanning' && (
        <div className="bg-black rounded-2xl overflow-hidden relative">
          <video
            ref={videoRef}
            className="w-full aspect-video object-cover"
            muted
            playsInline
          />
          {/* Viewfinder overlay */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-48 h-48 border-2 border-white/70 rounded-2xl relative">
              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-amber-400 rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-amber-400 rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-amber-400 rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-amber-400 rounded-br-lg" />
            </div>
          </div>
          <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
            <p className="text-white text-sm text-center font-medium">Point at customer&apos;s QR code</p>
          </div>
          <button
            onClick={() => { stopCamera(); setState('idle'); }}
            className="absolute top-3 right-3 bg-black/60 text-white p-2 rounded-full"
          >
            <CameraOff size={16} />
          </button>
        </div>
      )}

      {/* SCANNED — show charge form */}
      {(state === 'scanned' || state === 'charging') && customer && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          {/* Customer info */}
          <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-200">
            <CheckCircle2 size={18} className="text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-900">{customer.name}</p>
              <p className="text-xs text-green-700">Wallet ID: {customer.walletId}</p>
            </div>
          </div>

          {/* Currency */}
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Currency</label>
            <div className="flex gap-2">
              {(['GBP', 'EUR'] as const).map((c) => (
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

          {/* Amount */}
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Amount *</label>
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
                autoFocus
              />
            </div>
          </div>

          {/* Reference */}
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Reference (optional)</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. Table 4, Order #142"
              maxLength={50}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          {/* Note */}
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Note (optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Coffee + sandwich"
              maxLength={100}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          {submitError && (
            <p className="text-xs text-red-600">{submitError}</p>
          )}

          <div className="flex gap-2">
            <button
              onClick={reset}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={submitCharge}
              disabled={state === 'charging'}
              className="flex-1 py-2.5 rounded-xl bg-indigo-500 text-white text-sm font-semibold hover:bg-indigo-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {state === 'charging' ? <Loader2 size={14} className="animate-spin" /> : null}
              Send Request
            </button>
          </div>
        </div>
      )}

      {/* SENT — polling status */}
      {state === 'sent' && charge && statusUi && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto ${
            chargeStatus === 'completed' ? 'bg-green-50' :
            chargeStatus === 'declined' || chargeStatus === 'failed' ? 'bg-red-50' :
            'bg-amber-50'
          }`}>
            <statusUi.icon size={24} className={statusUi.color} />
          </div>

          <div>
            <p className={`font-semibold text-base ${statusUi.color}`}>{statusUi.label}</p>
            <p className="text-xs text-slate-500 mt-1">
              {sym}{(charge.amount / 100).toFixed(2)} from {charge.customerName}
            </p>
          </div>

          {chargeStatus === 'pending_customer' && (
            <p className="text-xs text-slate-400">
              The customer will see a notification in their wallet app. Expires in 5 minutes.
            </p>
          )}

          <button
            onClick={reset}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
          >
            {chargeStatus === 'pending_customer' ? 'New Scan' : 'Done'}
          </button>
        </div>
      )}
    </div>
  );
}
