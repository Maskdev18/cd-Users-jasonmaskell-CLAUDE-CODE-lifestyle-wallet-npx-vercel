'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Send,
  Star,
  Trash2,
  RefreshCw,
  CheckCircle2,
  ChevronRight,
  Plus,
  Wallet,
} from 'lucide-react';

type Currency = 'GBP' | 'EUR';

interface SavedPayee {
  id: string;
  name: string;
  paymentType: 'wallet_transfer';
  walletId?: string;
  defaultReference?: string;
  currency: Currency;
}

function amountToPence(val: string): number {
  const num = parseFloat(val.replace(/,/g, ''));
  return isNaN(num) ? 0 : Math.round(num * 100);
}

function fmtAmount(minor: number, currency: Currency) {
  const sym = currency === 'GBP' ? '£' : '€';
  return `${sym}${(minor / 100).toFixed(2)}`;
}

export default function NewPaymentPage() {
  const router = useRouter();

  const [currency, setCurrency] = useState<Currency>('GBP');
  const [recipientName, setRecipientName] = useState('');
  const [walletId, setWalletId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [saveAsPayee, setSaveAsPayee] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ batchId: string; message: string } | null>(null);

  const [payees, setPayees] = useState<SavedPayee[]>([]);
  const [payeesLoading, setPayeesLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => { loadPayees(); }, []);

  const loadPayees = async () => {
    try {
      const res = await fetch('/api/business/payees');
      if (res.ok) {
        const d = await res.json();
        setPayees((d.payees || []).filter((p: SavedPayee) => p.paymentType === 'wallet_transfer'));
      }
    } finally {
      setPayeesLoading(false);
    }
  };

  const fillFromPayee = (payee: SavedPayee) => {
    setRecipientName(payee.name);
    setCurrency(payee.currency);
    setWalletId(payee.walletId || '');
    setReference(payee.defaultReference || '');
  };

  const deletePayee = async (id: string) => {
    setDeletingId(id);
    try {
      await fetch(`/api/business/payees/${id}`, { method: 'DELETE' });
      setPayees((prev) => prev.filter((p) => p.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/business/payments/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientName,
          paymentType: 'wallet_transfer',
          walletId,
          amount: amountToPence(amountStr),
          currency,
          reference,
          description,
          saveAsPayee,
        }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error || 'Payment failed'); return; }
      setSuccess({ batchId: d.batchId, message: d.message });
      if (saveAsPayee) loadPayees();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSuccess(null);
    setRecipientName('');
    setWalletId('');
    setAmountStr('');
    setReference('');
    setDescription('');
    setSaveAsPayee(false);
    setError('');
  };

  if (success) {
    return (
      <div className="max-w-lg mx-auto mt-12 text-center space-y-5">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 size={32} className="text-green-500" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Payment Submitted</h2>
          <p className="text-slate-500 text-sm mt-1">{success.message}</p>
        </div>
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-left text-sm text-amber-800">
          The wallet owner will receive a notification to approve this payment. Once approved it will be processed automatically.
        </div>
        <div className="flex gap-3 justify-center pt-2">
          <button
            onClick={resetForm}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            <Plus size={16} /> New Payment
          </button>
          <Link
            href={`/business/payments?batch=${success.batchId}`}
            className="flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            View Status <ChevronRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/business/payments"
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">New Payment</h1>
          <p className="text-slate-500 text-sm mt-0.5">Send to a Lifestyle Money wallet — requires wallet owner approval</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-2 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Currency */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Wallet size={15} className="text-amber-500" />
              <p className="text-sm font-semibold text-slate-700">Lifestyle Money Wallet Transfer</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['GBP', 'EUR'] as Currency[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                    currency === c
                      ? 'bg-amber-500 border-amber-500 text-slate-900'
                      : 'border-slate-200 text-slate-600 hover:border-amber-300'
                  }`}
                >
                  {c === 'GBP' ? '🇬🇧 GBP' : '🇪🇺 EUR'}
                </button>
              ))}
            </div>
          </div>

          {/* Recipient */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <p className="text-sm font-semibold text-slate-700">Recipient</p>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Name *</label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="e.g. Acme Ltd"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Wallet ID or Email *</label>
              <input
                type="text"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="lm-xxxxxxxx or user@example.com"
              />
            </div>
          </div>

          {/* Amount + reference */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <p className="text-sm font-semibold text-slate-700">Payment Details</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Amount *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                    {currency === 'GBP' ? '£' : '€'}
                  </span>
                  <input
                    type="text"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value.replace(/[^0-9.]/g, ''))}
                    required
                    className="w-full border border-slate-200 rounded-lg pl-7 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                    placeholder="0.00"
                  />
                </div>
                {amountStr && (
                  <p className="text-xs text-slate-400 mt-1">= {fmtAmount(amountToPence(amountStr), currency)}</p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Reference * <span className="text-slate-400">(max 18 chars)</span></label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value.slice(0, 18))}
                  required
                  maxLength={18}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  placeholder="INV-001"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Description (optional)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="e.g. Monthly retainer — March 2026"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={saveAsPayee}
              onChange={(e) => setSaveAsPayee(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
            <div>
              <p className="text-sm font-medium text-slate-800">Save as regular payee</p>
              <p className="text-xs text-slate-500">Quickly reuse these details for future payments</p>
            </div>
            <Star size={16} className={`ml-auto ${saveAsPayee ? 'text-amber-500 fill-amber-500' : 'text-slate-300'}`} />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-900 font-bold px-6 py-3.5 rounded-xl text-sm transition-colors"
          >
            {submitting ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />}
            {submitting ? 'Submitting...' : 'Submit for Approval'}
          </button>

          <p className="text-xs text-slate-400 text-center">
            All payments require wallet owner approval before processing.
          </p>
        </form>

        {/* Saved payees */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
              <Star size={14} className="text-amber-500" />
              <p className="text-sm font-semibold text-slate-700">Saved Payees</p>
            </div>
            {payeesLoading ? (
              <div className="p-6 text-center">
                <RefreshCw size={16} className="animate-spin text-slate-400 mx-auto" />
              </div>
            ) : payees.length === 0 ? (
              <div className="p-5 text-center">
                <p className="text-xs text-slate-400">No saved payees yet.</p>
                <p className="text-xs text-slate-400 mt-0.5">Check "Save as regular payee" when submitting a payment.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {payees.map((payee) => (
                  <div key={payee.id} className="group px-4 py-3 hover:bg-slate-50 transition-colors">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => fillFromPayee(payee)} className="flex-1 text-left min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{payee.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Wallet · {payee.currency}</p>
                        {payee.walletId && (
                          <p className="text-[11px] font-mono text-slate-400 truncate">{payee.walletId}</p>
                        )}
                      </button>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => fillFromPayee(payee)}
                          className="p-1 rounded hover:bg-amber-100 text-slate-400 hover:text-amber-600 transition-colors"
                          title="Use this payee"
                        >
                          <ChevronRight size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePayee(payee.id)}
                          disabled={deletingId === payee.id}
                          className="p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-500 transition-colors"
                          title="Remove payee"
                        >
                          {deletingId === payee.id
                            ? <RefreshCw size={12} className="animate-spin" />
                            : <Trash2 size={12} />}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-amber-800 mb-1">Paying multiple recipients?</p>
            <p className="text-xs text-amber-700 mb-3">Upload a CSV or Excel file to send up to 500 wallet payments at once.</p>
            <Link
              href="/business/payments/bulk-upload"
              className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800"
            >
              Bulk Upload <ChevronRight size={12} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
