'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Ticket, CheckCircle2, Loader2, Copy, Mail } from 'lucide-react';
import type { Ticket as TicketType } from '@/types/ticket';

type Step = 'form' | 'submitting' | 'success';

const CURRENCIES = ['GBP', 'EUR', 'USD'] as const;
const SYM: Record<string, string> = { GBP: '£', EUR: '€', USD: '$' };

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtPrice(ticket: TicketType) {
  return `${SYM[ticket.currency] ?? ticket.currency}${(ticket.price / 100).toFixed(2)}`;
}

const STATUS_COLORS: Record<string, string> = {
  unclaimed: 'bg-amber-100 text-amber-700',
  claimed:   'bg-green-100 text-green-700',
  used:      'bg-slate-100 text-slate-500',
  expired:   'bg-red-100 text-red-600',
};

export default function SellTicketsPage() {
  const [step, setStep] = useState<Step>('form');
  const [eventName, setEventName]     = useState('');
  const [eventDate, setEventDate]     = useState('');
  const [eventVenue, setEventVenue]   = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice]             = useState('');
  const [currency, setCurrency]       = useState<typeof CURRENCIES[number]>('GBP');
  const [email, setEmail]             = useState('');
  const [error, setError]             = useState('');
  const [result, setResult]           = useState<{ ticket: TicketType; claimUrl: string } | null>(null);
  const [recentTickets, setRecentTickets] = useState<TicketType[]>([]);
  const [copied, setCopied]           = useState(false);

  useEffect(() => {
    fetch('/api/business/pos/tickets')
      .then((r) => r.json())
      .then((d) => { if (d.tickets) setRecentTickets(d.tickets.slice(0, 10)); })
      .catch(() => {});
  }, [step]); // refetch after each sale

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const priceMinor = Math.round(parseFloat(price) * 100);
    if (!priceMinor || priceMinor <= 0) { setError('Enter a valid price'); return; }
    setStep('submitting');

    try {
      const res = await fetch('/api/business/pos/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventName, eventDate, eventVenue, description,
          price: priceMinor, currency, customerEmail: email,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to create ticket'); setStep('form'); return; }
      setResult(data);
      setStep('success');
    } catch {
      setError('Network error — please try again');
      setStep('form');
    }
  }

  function copyLink() {
    if (!result) return;
    navigator.clipboard.writeText(result.claimUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function reset() {
    setStep('form');
    setEventName('');
    setEventDate('');
    setEventVenue('');
    setDescription('');
    setPrice('');
    setEmail('');
    setError('');
    setResult(null);
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/business/pos" className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft size={18} className="text-slate-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Sell Tickets</h1>
          <p className="text-xs text-slate-500">Create a ticket — it&apos;s emailed to the customer to add to their wallet</p>
        </div>
      </div>

      {/* Success */}
      {step === 'success' && result && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center">
              <CheckCircle2 size={28} className="text-green-500" />
            </div>
            <div>
              <p className="font-bold text-slate-900 text-lg">Ticket Created!</p>
              <p className="text-sm text-slate-500 mt-0.5">
                An email has been sent to <span className="font-medium text-slate-700">{result.ticket.customerEmail}</span> with instructions to add the ticket to their Lifestyle Wallet.
              </p>
            </div>
          </div>

          {/* Ticket stub preview */}
          <div className="rounded-2xl overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-teal-600 to-emerald-500 px-5 py-4">
              <p className="text-white/70 text-xs font-medium uppercase tracking-wide">Lifestyle Wallet · Ticket</p>
              <p className="text-white font-bold text-lg mt-0.5">{result.ticket.eventName}</p>
            </div>
            <div className="bg-white px-5 py-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-slate-400 text-xs">Date</p>
                <p className="font-semibold text-slate-800">{fmtDate(result.ticket.eventDate)}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Price</p>
                <p className="font-semibold text-slate-800">{fmtPrice(result.ticket)}</p>
              </div>
              {result.ticket.eventVenue && (
                <div className="col-span-2">
                  <p className="text-slate-400 text-xs">Venue</p>
                  <p className="font-semibold text-slate-800">{result.ticket.eventVenue}</p>
                </div>
              )}
              <div className="col-span-2">
                <p className="text-slate-400 text-xs">Ref</p>
                <p className="font-mono font-semibold text-slate-800">{result.ticket.ticketRef}</p>
              </div>
            </div>
          </div>

          {/* Claim link */}
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">Customer claim link</p>
            <div className="flex gap-2">
              <input
                readOnly
                value={result.claimUrl}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-600 bg-slate-50 overflow-hidden text-ellipsis"
              />
              <button
                onClick={copyLink}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold shrink-0"
              >
                <Copy size={13} />
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-1">
              <Mail size={11} />
              This link was also emailed to the customer automatically.
            </p>
          </div>

          <button
            onClick={reset}
            className="w-full py-3 rounded-xl bg-teal-500 text-white font-semibold text-sm hover:bg-teal-600 transition-colors"
          >
            Sell Another Ticket
          </button>
        </div>
      )}

      {/* Form */}
      {(step === 'form' || step === 'submitting') && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Event Name *</label>
            <input
              required
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="e.g. Summer Music Festival"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1.5 block">Event Date *</label>
              <input
                required
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1.5 block">Venue</label>
              <input
                value={eventVenue}
                onChange={(e) => setEventVenue(e.target.value)}
                placeholder="e.g. The O2, London"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. VIP access, General admission…"
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 resize-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Price *</label>
            <div className="flex gap-2">
              <div className="flex gap-1">
                {CURRENCIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`px-3 py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                      currency === c
                        ? 'bg-teal-500 border-teal-500 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">{SYM[currency]}</span>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Customer Email *</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="customer@example.com"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
            />
            <p className="text-[11px] text-slate-400 mt-1">The ticket and a claim link will be emailed to this address.</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">{error}</div>
          )}

          <button
            type="submit"
            disabled={step === 'submitting'}
            className="w-full py-3 rounded-xl bg-teal-500 text-white font-semibold text-sm hover:bg-teal-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {step === 'submitting' ? (
              <><Loader2 size={15} className="animate-spin" /> Creating Ticket…</>
            ) : (
              <><Ticket size={15} /> Create & Email Ticket</>
            )}
          </button>
        </form>
      )}

      {/* Recent tickets */}
      {recentTickets.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 px-1">Recently Sold</p>
          <div className="space-y-2">
            {recentTickets.map((t) => (
              <div key={t.id} className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center flex-shrink-0">
                  <Ticket size={16} className="text-teal-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{t.eventName}</p>
                  <p className="text-xs text-slate-400">{t.customerEmail} · {fmtDate(t.eventDate)}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-slate-900">{fmtPrice(t)}</p>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${STATUS_COLORS[t.status]}`}>
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
