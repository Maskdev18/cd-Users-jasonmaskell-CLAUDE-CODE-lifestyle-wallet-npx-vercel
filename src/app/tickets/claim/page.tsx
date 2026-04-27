'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Ticket, CheckCircle2, XCircle, Loader2, ArrowRight } from 'lucide-react';

const SYM: Record<string, string> = { GBP: '£', EUR: '€', USD: '$' };

interface TicketPreview {
  id: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  description: string;
  price: number;
  currency: string;
  businessName: string;
  ticketRef: string;
  status: string;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
}

function ClaimContent() {
  const params = useSearchParams();
  const router  = useRouter();
  const token   = params.get('token') ?? '';

  const [ticket, setTicket]   = useState<TicketPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed]   = useState(false);
  const [claimErr, setClaimErr] = useState('');

  useEffect(() => {
    if (!token) { setFetchErr('No claim token found in this link.'); setLoading(false); return; }
    fetch(`/api/wallet/tickets/claim?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.ticket) setTicket(d.ticket);
        else setFetchErr(d.error ?? 'Ticket not found');
      })
      .catch(() => setFetchErr('Could not load ticket details.'))
      .finally(() => setLoading(false));
  }, [token]);

  async function claimTicket() {
    setClaiming(true);
    setClaimErr('');
    try {
      const res = await fetch('/api/wallet/tickets/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/?redirect=/tickets/claim?token=${encodeURIComponent(token)}`);
          return;
        }
        setClaimErr(data.error ?? 'Could not claim ticket');
      } else {
        setClaimed(true);
      }
    } catch {
      setClaimErr('Network error — please try again');
    } finally {
      setClaiming(false);
    }
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 size={28} className="animate-spin text-teal-500" />
    </div>
  );

  if (fetchErr) return (
    <div className="max-w-sm mx-auto mt-16 text-center px-5">
      <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
        <XCircle size={26} className="text-red-500" />
      </div>
      <p className="font-semibold text-gray-900 mb-2">Ticket not found</p>
      <p className="text-sm text-gray-500">{fetchErr}</p>
    </div>
  );

  if (claimed) return (
    <div className="max-w-sm mx-auto mt-16 text-center px-5">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-5">
        <CheckCircle2 size={30} className="text-green-500" />
      </div>
      <p className="font-bold text-gray-900 text-xl mb-2">Ticket Added!</p>
      <p className="text-sm text-gray-500 mb-6">
        Your ticket for <span className="font-semibold text-gray-800">{ticket?.eventName}</span> is now in your Lifestyle Wallet.
      </p>
      <button
        onClick={() => router.push('/dashboard')}
        className="w-full py-3 rounded-xl font-semibold text-white text-sm flex items-center justify-center gap-2"
        style={{ background: 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)' }}
      >
        View My Wallet
        <ArrowRight size={15} />
      </button>
    </div>
  );

  if (ticket?.status === 'claimed' || ticket?.status === 'used') return (
    <div className="max-w-sm mx-auto mt-16 text-center px-5">
      <div className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto mb-4">
        <Ticket size={24} className="text-amber-500" />
      </div>
      <p className="font-semibold text-gray-900 mb-2">Already Claimed</p>
      <p className="text-sm text-gray-500">This ticket has already been added to a wallet.</p>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: '#f8fafc' }}>
      <div className="max-w-sm mx-auto px-4 pt-12 pb-10 space-y-5">
        {/* Header */}
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3"
            style={{ background: 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)' }}>
            <Ticket size={26} className="text-white" />
          </div>
          <p className="text-xs font-semibold text-teal-600 uppercase tracking-wide mb-1">Lifestyle Wallet</p>
          <h1 className="text-2xl font-bold text-gray-900">You have a ticket!</h1>
          <p className="text-sm text-gray-500 mt-1">Add it to your Lifestyle Wallet to use it at the event.</p>
        </div>

        {/* Ticket card */}
        {ticket && (
          <div className="rounded-2xl overflow-hidden shadow-md">
            {/* Top band */}
            <div className="px-5 py-5"
              style={{ background: 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)' }}>
              <p className="text-white/70 text-xs font-medium uppercase tracking-wide">{ticket.businessName}</p>
              <p className="text-white font-bold text-xl mt-1 leading-tight">{ticket.eventName}</p>
              {ticket.description && (
                <p className="text-white/80 text-xs mt-1">{ticket.description}</p>
              )}
            </div>

            {/* Perforation */}
            <div className="relative bg-white">
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-100" />
              <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-100" />
              <div className="mx-3 border-t-2 border-dashed border-slate-200" />
            </div>

            {/* Body */}
            <div className="bg-white px-5 py-4 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide">Date</p>
                <p className="text-sm font-semibold text-slate-800 mt-0.5">{fmtDate(ticket.eventDate)}</p>
              </div>
              {ticket.eventVenue && (
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Venue</p>
                  <p className="text-sm font-semibold text-slate-800 mt-0.5">{ticket.eventVenue}</p>
                </div>
              )}
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide">Price Paid</p>
                <p className="text-sm font-semibold text-slate-800 mt-0.5">
                  {SYM[ticket.currency] ?? ticket.currency}{(ticket.price / 100).toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide">Ticket Ref</p>
                <p className="text-sm font-mono font-semibold text-slate-800 mt-0.5">{ticket.ticketRef}</p>
              </div>
            </div>
          </div>
        )}

        {claimErr && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">{claimErr}</div>
        )}

        <button
          onClick={claimTicket}
          disabled={claiming}
          className="w-full py-4 rounded-2xl font-bold text-white text-base flex items-center justify-center gap-2 disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)' }}
        >
          {claiming ? <Loader2 size={18} className="animate-spin" /> : <Ticket size={18} />}
          {claiming ? 'Adding to Wallet…' : 'Add to My Wallet'}
        </button>

        <p className="text-center text-xs text-slate-400">
          You&apos;ll need to be logged in to your Lifestyle Wallet to claim this ticket.
        </p>
      </div>
    </div>
  );
}

export default function ClaimPage() {
  return (
    <Suspense fallback={
      <div className="flex justify-center py-20">
        <Loader2 size={28} className="animate-spin text-teal-500" />
      </div>
    }>
      <ClaimContent />
    </Suspense>
  );
}
