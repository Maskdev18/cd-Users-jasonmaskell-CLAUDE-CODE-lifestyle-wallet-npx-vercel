'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { TicketListing } from '@/types/ticket';

function fmt(minor: number, currency: string) {
  const sym = currency === 'GBP' ? '£' : currency === 'EUR' ? '€' : '$';
  return `${sym}${(minor / 100).toFixed(2)}`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function BuyPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const listingId = searchParams.get('id');

  const [listing, setListing] = useState<TicketListing | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [purchased, setPurchased] = useState(false);
  const [purchaseErr, setPurchaseErr] = useState('');

  useEffect(() => {
    if (!listingId) { setLoadErr('No ticket ID provided.'); return; }

    fetch(`/api/tickets/listing?id=${listingId}`)
      .then(r => r.json())
      .then(d => {
        if (d.listing) setListing(d.listing);
        else setLoadErr(d.error ?? 'Ticket not found');
      })
      .catch(() => setLoadErr('Failed to load ticket'));

    // Check wallet session
    fetch('/api/wallet/me')
      .then(r => { if (r.ok) setIsLoggedIn(true); })
      .catch(() => {});
  }, [listingId]);

  async function handlePurchase() {
    if (!listing) return;
    setPurchasing(true);
    setPurchaseErr('');
    try {
      const res = await fetch('/api/tickets/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: listing.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/?ref=ticket&next=/tickets/buy?id=${listing.id}`);
          return;
        }
        throw new Error(data.error ?? 'Purchase failed');
      }
      setPurchased(true);
    } catch (err) {
      setPurchaseErr(err instanceof Error ? err.message : 'Purchase failed');
    } finally {
      setPurchasing(false);
    }
  }

  // ── Error state ───────────────────────────────────────────────────────────
  if (loadErr) return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-slate-50">
      <div className="text-5xl mb-4">🎫</div>
      <h1 className="text-xl font-bold text-slate-900 mb-2">Ticket not found</h1>
      <p className="text-slate-500 text-sm text-center">{loadErr}</p>
    </div>
  );

  // ── Loading ───────────────────────────────────────────────────────────────
  if (!listing) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  // ── Success ───────────────────────────────────────────────────────────────
  if (purchased) return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6"
      style={{ background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 60%, #065f46 100%)' }}>
      <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mb-6">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <path d="M8 20l8 8 16-16" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-white mb-2 text-center">Ticket Added!</h1>
      <p className="text-white/80 text-sm text-center mb-2">{listing.eventName}</p>
      <p className="text-white/60 text-xs text-center mb-8">{fmtDate(listing.eventDate)}{listing.eventVenue ? ` · ${listing.eventVenue}` : ''}</p>
      <button
        onClick={() => router.push('/dashboard')}
        className="bg-white text-teal-800 font-bold px-8 py-3.5 rounded-2xl text-sm"
      >
        View in My Wallet
      </button>
    </div>
  );

  // ── Main ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero */}
      <div className="px-5 pt-12 pb-8 text-center"
        style={{ background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 60%, #065f46 100%)' }}>
        <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <path d="M4 12a2 2 0 0 1 0-4V6a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v2a2 2 0 0 1 0 4v2a2 2 0 0 1 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 1 0-4v-2z"
              stroke="white" strokeWidth="1.8" fill="rgba(255,255,255,0.1)"/>
          </svg>
        </div>
        <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-2">{listing.businessName}</p>
        <h1 className="text-2xl font-bold text-white mb-1">{listing.eventName}</h1>
        {listing.eventVenue && <p className="text-white/70 text-sm">{listing.eventVenue}</p>}
      </div>

      <div className="px-5 -mt-4 pb-10 space-y-4 max-w-md mx-auto">
        {/* Ticket card */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Perforation line */}
          <div className="relative h-0 flex items-center">
            <div className="absolute -left-3 w-6 h-6 bg-slate-50 rounded-full" />
            <div className="w-full border-t-2 border-dashed border-slate-200 mx-3" />
            <div className="absolute -right-3 w-6 h-6 bg-slate-50 rounded-full" />
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Date</p>
                <p className="text-sm font-semibold text-slate-900">{fmtDate(listing.eventDate)}</p>
              </div>
              {listing.eventVenue && (
                <div>
                  <p className="text-xs text-slate-400 mb-0.5">Venue</p>
                  <p className="text-sm font-semibold text-slate-900">{listing.eventVenue}</p>
                </div>
              )}
            </div>

            {listing.description && (
              <div>
                <p className="text-xs text-slate-400 mb-0.5">About this event</p>
                <p className="text-sm text-slate-600 leading-relaxed">{listing.description}</p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-400">Price per ticket</p>
                <p className="text-2xl font-black text-slate-900">{fmt(listing.price, listing.currency)}</p>
              </div>
              {listing.maxTickets && (
                <div className="text-right">
                  <p className="text-xs text-slate-400">Availability</p>
                  <p className="text-sm font-semibold text-teal-700">
                    {Math.max(0, listing.maxTickets - listing.ticketsSold)} left
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Purchase / login section */}
        {listing.status !== 'active' ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
            <p className="text-red-700 font-semibold text-sm">
              {listing.status === 'sold_out' ? 'Sold Out' : 'Tickets Unavailable'}
            </p>
          </div>
        ) : isLoggedIn ? (
          <div className="space-y-3">
            {purchaseErr && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm text-center">
                {purchaseErr}
              </div>
            )}
            <button
              onClick={handlePurchase}
              disabled={purchasing}
              className="w-full py-4 rounded-2xl font-bold text-white text-base flex items-center justify-center gap-2 disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, #0d9488, #0f766e)' }}
            >
              {purchasing ? (
                <><span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Processing…</>
              ) : (
                `Get Ticket · ${fmt(listing.price, listing.currency)}`
              )}
            </button>
            <p className="text-center text-xs text-slate-400">Ticket will appear in your Lifestyle Money wallet</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="text-center">
              <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #0d9488, #0f766e)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M4 9a2 2 0 0 1 0-3V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 1 0 3v2a2 2 0 0 1 0 3v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 1 0-3V9z"
                    stroke="white" strokeWidth="1.8"/>
                </svg>
              </div>
              <h2 className="font-bold text-slate-900 text-base">Buy with Lifestyle Money</h2>
              <p className="text-slate-500 text-xs mt-1">Sign in or create a free wallet to purchase this ticket</p>
            </div>
            <a
              href={`/?next=/tickets/buy%3Fid%3D${listing.id}`}
              className="block w-full py-3.5 rounded-xl font-bold text-white text-sm text-center"
              style={{ background: 'linear-gradient(135deg, #0d9488, #0f766e)' }}
            >
              Sign In to Buy Ticket
            </a>
            <a
              href="/"
              className="block w-full py-3.5 rounded-xl font-semibold text-teal-700 text-sm text-center border-2 border-teal-200 bg-teal-50"
            >
              Create Free Wallet
            </a>
            <p className="text-center text-xs text-slate-400">
              Lifestyle Money is a free digital wallet — sign up takes 2 minutes
            </p>
          </div>
        )}

        {/* Powered by */}
        <div className="text-center pt-2">
          <p className="text-xs text-slate-400">Powered by <span className="font-semibold text-slate-600">lifestyle.money</span></p>
        </div>
      </div>
    </div>
  );
}

export default function BuyTicketPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <BuyPage />
    </Suspense>
  );
}
