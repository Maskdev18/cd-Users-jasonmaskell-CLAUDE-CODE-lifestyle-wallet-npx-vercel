'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Copy, CheckCircle2, Share2, Mail, ExternalLink, Ticket, Plus } from 'lucide-react';
import type { TicketListing } from '@/types/ticket';

const CURRENCIES = ['GBP', 'EUR', 'USD'];

function fmt(minor: number, currency: string) {
  const sym = currency === 'GBP' ? '£' : currency === 'EUR' ? '€' : '$';
  return `${sym}${(minor / 100).toFixed(2)}`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function statusBadge(status: string) {
  const cfg: Record<string, string> = {
    active: 'bg-green-100 text-green-700',
    paused: 'bg-amber-100 text-amber-700',
    ended: 'bg-slate-100 text-slate-500',
    sold_out: 'bg-red-100 text-red-700',
  };
  return cfg[status] ?? cfg.active;
}

export default function BusinessTicketsPage() {
  const router = useRouter();
  const [view, setView] = useState<'list' | 'create' | 'success'>('list');
  const [listings, setListings] = useState<TicketListing[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [createdListing, setCreatedListing] = useState<TicketListing | null>(null);
  const [publicUrl, setPublicUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [emailTarget, setEmailTarget] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventVenue, setEventVenue] = useState('');
  const [description, setDescription] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [currency, setCurrency] = useState('GBP');
  const [maxTickets, setMaxTickets] = useState('');

  useEffect(() => {
    setLoadingList(true);
    fetch('/api/business/pos/ticket-listings')
      .then(r => r.json())
      .then(d => { if (d.listings) setListings(d.listings); })
      .catch(() => {})
      .finally(() => setLoadingList(false));
  }, [view]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const price = Math.round(parseFloat(priceStr) * 100);
    if (isNaN(price) || price <= 0) { setError('Enter a valid price'); return; }
    setSubmitting(true);
    try {
      const res = await fetch('/api/business/pos/ticket-listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventName: eventName.trim(), eventDate,
          eventVenue: eventVenue.trim(), description: description.trim(),
          price, currency,
          maxTickets: maxTickets ? parseInt(maxTickets) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to create');
      setCreatedListing(data.listing);
      setPublicUrl(data.publicUrl);
      setView('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create');
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setEventName(''); setEventDate(''); setEventVenue('');
    setDescription(''); setPriceStr(''); setCurrency('GBP');
    setMaxTickets(''); setCreatedListing(null); setPublicUrl('');
    setEmailTarget(''); setEmailSent(false); setCopied(false);
  }

  async function copyLink() {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function shareWhatsApp() {
    const text = encodeURIComponent(
      `🎫 ${createdListing?.eventName}\n📅 ${fmtDate(createdListing?.eventDate ?? '')}\n📍 ${createdListing?.eventVenue ?? ''}\n\nGet your ticket: ${publicUrl}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }

  function shareEmail() {
    if (!createdListing) return;
    const subject = encodeURIComponent(`Tickets: ${createdListing.eventName}`);
    const body = encodeURIComponent(
      `Hi,\n\nTickets are now available for ${createdListing.eventName}.\n\n📅 ${fmtDate(createdListing.eventDate)}\n📍 ${createdListing.eventVenue}\n💷 ${fmt(createdListing.price, createdListing.currency)} per ticket\n\nBuy your ticket:\n${publicUrl}\n\nSee you there!`
    );
    window.open(`mailto:${emailTarget}?subject=${subject}&body=${body}`, '_self');
    setEmailSent(true);
  }

  // ── List ──────────────────────────────────────────────────────────────────
  if (view === 'list') return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
            <ArrowLeft size={18} className="text-slate-600" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Sell Tickets</h1>
            <p className="text-xs text-slate-500">Create shareable links for your events</p>
          </div>
        </div>
        <button
          onClick={() => { resetForm(); setView('create'); }}
          className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
        >
          <Plus size={16} /> New Event
        </button>
      </div>

      {loadingList ? (
        <div className="flex justify-center py-12">
          <div className="w-7 h-7 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Ticket size={40} className="text-slate-300 mx-auto mb-4" />
          <p className="font-semibold text-slate-700 mb-1">No ticket events yet</p>
          <p className="text-sm text-slate-400 mb-6">Create an event to get a shareable link for social media or your website</p>
          <button onClick={() => { resetForm(); setView('create'); }}
            className="bg-teal-600 text-white font-semibold px-6 py-2.5 rounded-xl text-sm">
            Create First Event
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((l) => {
            const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://lifestyle.money'}/tickets/buy?id=${l.id}`;
            return (
              <div key={l.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-teal-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Ticket size={18} className="text-teal-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="font-semibold text-slate-900 truncate">{l.eventName}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${statusBadge(l.status)}`}>
                        {l.status === 'sold_out' ? 'Sold Out' : l.status.charAt(0).toUpperCase() + l.status.slice(1)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{fmtDate(l.eventDate)}{l.eventVenue ? ` · ${l.eventVenue}` : ''}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {fmt(l.price, l.currency)} · {l.ticketsSold} sold{l.maxTickets ? ` of ${l.maxTickets}` : ''}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <div className="flex-1 bg-slate-50 rounded-lg px-3 py-1.5 min-w-0">
                    <p className="text-xs text-slate-500 font-mono truncate">{url}</p>
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(url)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold flex-shrink-0">
                    <Copy size={12} /> Copy
                  </button>
                  <a href={url} target="_blank" rel="noreferrer"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex-shrink-0">
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ── Create ────────────────────────────────────────────────────────────────
  if (view === 'create') return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setView('list')} className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft size={18} className="text-slate-600" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Create Ticket Event</h1>
          <p className="text-xs text-slate-500">You&apos;ll get a shareable link to post anywhere</p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm">{error}</div>}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Event Name *</label>
          <input required value={eventName} onChange={e => setEventName(e.target.value)}
            placeholder="e.g. Rooftop Comedy Night"
            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Date *</label>
            <input required type="date" value={eventDate} onChange={e => setEventDate(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Venue</label>
            <input value={eventVenue} onChange={e => setEventVenue(e.target.value)} placeholder="Venue name"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Description</label>
          <textarea value={description} onChange={e => setDescription(e.target.value)}
            placeholder="Describe the event…" rows={3}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 resize-none" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Price *</label>
            <div className="flex gap-2">
              <select value={currency} onChange={e => setCurrency(e.target.value)}
                className="px-2 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white">
                {CURRENCIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <input required type="number" min="0.01" step="0.01" value={priceStr}
                onChange={e => setPriceStr(e.target.value)} placeholder="20.00"
                className="flex-1 px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Max Tickets <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input type="number" min="1" value={maxTickets} onChange={e => setMaxTickets(e.target.value)}
              placeholder="Unlimited"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
          </div>
        </div>

        <button type="submit" disabled={submitting}
          className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm disabled:opacity-60 transition-colors">
          {submitting ? 'Creating…' : 'Create & Get Shareable Link'}
        </button>
      </form>
    </div>
  );

  // ── Success / Share ───────────────────────────────────────────────────────
  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => setView('list')} className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft size={18} className="text-slate-600" />
        </button>
        <h1 className="text-xl font-bold text-slate-900">Share Your Ticket Link</h1>
      </div>

      {createdListing && (
        <div className="bg-teal-600 rounded-2xl p-5 text-white">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 size={18} className="text-white/80" />
            <p className="text-xs text-white/70 font-semibold uppercase tracking-widest">Event Created</p>
          </div>
          <p className="text-xl font-bold">{createdListing.eventName}</p>
          <p className="text-white/80 text-sm mt-0.5">
            {fmtDate(createdListing.eventDate)}{createdListing.eventVenue ? ` · ${createdListing.eventVenue}` : ''}
          </p>
          <p className="text-white/80 text-sm">{fmt(createdListing.price, createdListing.currency)} per ticket</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
        {/* Link */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Your ticket link</p>
          <div className="flex gap-2">
            <div className="flex-1 bg-slate-50 rounded-xl px-3 py-2.5 min-w-0">
              <p className="text-xs text-slate-600 font-mono truncate">{publicUrl}</p>
            </div>
            <button onClick={copyLink}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-bold flex-shrink-0">
              {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2">Post this on your website, Instagram, Facebook, or anywhere your audience is.</p>
        </div>

        {/* Social share */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Share via</p>
          <div className="grid grid-cols-4 gap-2">
            <button onClick={shareWhatsApp}
              className="flex flex-col items-center gap-1.5 py-3 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: '#25D366' }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="white">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.112 1.522 5.84L0 24l6.335-1.493A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.89 0-3.663-.518-5.176-1.418l-.371-.22-3.853.908.972-3.741-.242-.386A9.96 9.96 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                </svg>
              </div>
              <span className="text-slate-600 text-[11px] font-medium">WhatsApp</span>
            </button>

            <button onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicUrl)}`, '_blank')}
              className="flex flex-col items-center gap-1.5 py-3 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="w-9 h-9 rounded-full flex items-center justify-center bg-blue-600">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="white"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
              </div>
              <span className="text-slate-600 text-[11px] font-medium">Facebook</span>
            </button>

            <button onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`🎫 ${createdListing?.eventName} — get your ticket: ${publicUrl}`)}`, '_blank')}
              className="flex flex-col items-center gap-1.5 py-3 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="w-9 h-9 rounded-full flex items-center justify-center bg-black">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="white"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
              </div>
              <span className="text-slate-600 text-[11px] font-medium">X / Twitter</span>
            </button>

            <button onClick={() => navigator.share?.({ title: createdListing?.eventName, url: publicUrl }).catch(() => copyLink())}
              className="flex flex-col items-center gap-1.5 py-3 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-700">
                <Share2 size={15} className="text-white" />
              </div>
              <span className="text-slate-600 text-[11px] font-medium">More</span>
            </button>
          </div>
        </div>

        {/* Email a customer */}
        <div className="pt-1 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1">
            <Mail size={11} /> Email link to a customer
          </p>
          {emailSent ? (
            <div className="flex items-center gap-2 text-green-700 text-sm">
              <CheckCircle2 size={16} /> Email client opened — send it from there
            </div>
          ) : (
            <div className="flex gap-2">
              <input type="email" value={emailTarget} onChange={e => setEmailTarget(e.target.value)}
                placeholder="customer@example.com"
                className="flex-1 px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
              <button onClick={shareEmail} disabled={!emailTarget.includes('@')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-semibold disabled:opacity-40">
                Send
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={() => { resetForm(); setView('create'); }}
          className="flex-1 py-3 rounded-xl border-2 border-teal-600 text-teal-700 font-semibold text-sm flex items-center justify-center gap-2">
          <Plus size={15} /> New Event
        </button>
        <button onClick={() => setView('list')}
          className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 font-semibold text-sm">
          View All Events
        </button>
      </div>
    </div>
  );
}
