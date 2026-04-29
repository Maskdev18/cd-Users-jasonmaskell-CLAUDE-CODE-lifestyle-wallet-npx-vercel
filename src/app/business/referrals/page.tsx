'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Copy, CheckCircle2, Share2, Mail, MessageSquare, Building2 } from 'lucide-react';
import type { BusinessAffiliateProfile, BusinessReferral, BusinessCommission } from '@/types/affiliate';

function fmtGbp(minor: number) {
  return `£${(minor / 100).toFixed(2)}`;
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function BusinessReferralsPage() {
  const router  = useRouter();
  const [profile, setProfile]         = useState<BusinessAffiliateProfile | null>(null);
  const [referrals, setReferrals]     = useState<BusinessReferral[]>([]);
  const [commissions, setCommissions] = useState<BusinessCommission[]>([]);
  const [activeTab, setActiveTab]     = useState<'referrals' | 'earnings'>('referrals');
  const [loading, setLoading]         = useState(true);
  const [showQR, setShowQR]           = useState(false);
  const [copied, setCopied]           = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/business/referrals/profile').then(r => r.json()),
      fetch('/api/business/referrals/referrals').then(r => r.json()).catch(() => ({})),
      fetch('/api/business/referrals/commissions').then(r => r.json()).catch(() => ({})),
    ]).then(([p, refs, coms]) => {
      if (p.profile) setProfile(p.profile);
      if (refs.referrals) setReferrals(refs.referrals);
      if (coms.commissions) setCommissions(coms.commissions);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function copyLink() {
    if (!profile) return;
    await navigator.clipboard.writeText(profile.affiliateLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function shareWhatsApp() {
    if (!profile) return;
    const text = encodeURIComponent(
      `${profile.businessName} recommends Lifestyle Money.\n\nCreate a free wallet to send & receive payments, then open a business account for bulk payments, QR payment collection, and more.\n\nSign up here:\n${profile.affiliateLink}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }

  function shareEmail() {
    if (!profile) return;
    const subject = encodeURIComponent(`${profile.businessName} recommends Lifestyle Money`);
    const body = encodeURIComponent(
      `Hi,\n\n${profile.businessName} uses Lifestyle Money — and we think you'd love it too.\n\nStart by creating a free personal wallet, then open a business account for:\n• Multi-currency accounts (GBP, EUR, USD)\n• Bulk payment uploads\n• QR payment collection at point of sale\n• Real-time transaction notifications\n\nSign up using our referral link:\n${profile.affiliateLink}\n\nBest regards,\n${profile.businessName}`
    );
    window.open(`mailto:?subject=${subject}&body=${body}`, '_self');
  }

  function shareSMS() {
    if (!profile) return;
    const body = encodeURIComponent(
      `${profile.businessName} recommends Lifestyle Money. Create your free wallet and business account here: ${profile.affiliateLink}`
    );
    window.open(`sms:?body=${body}`, '_self');
  }

  function shareNative() {
    if (!profile) return;
    if (navigator.share) {
      navigator.share({
        title: `${profile.businessName} recommends Lifestyle Money`,
        text: `${profile.businessName} recommends Lifestyle Money. Sign up with our referral link.`,
        url: profile.affiliateLink,
      }).catch(() => {});
    } else {
      copyLink();
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="w-7 h-7 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft size={18} className="text-slate-600" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Refer a Business</h1>
          <p className="text-xs text-slate-500">
            Share your link — earn 5% of fees from every business that signs up through you
          </p>
        </div>
      </div>

      {/* Stats */}
      {profile && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Earned', value: fmtGbp(profile.totalEarnedMinorUnits), sub: 'lifetime' },
            { label: 'Pending',      value: fmtGbp(profile.pendingMinorUnits),      sub: 'awaiting payout' },
            { label: 'Referrals',    value: String(profile.totalReferrals),          sub: 'businesses invited' },
          ].map(({ label, value, sub }) => (
            <div key={label} className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-400 font-medium mb-1">{label}</p>
              <p className="text-xl font-bold text-slate-900">{value}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* Referral link card */}
      {profile && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          {/* Code */}
          <div>
            <p className="text-xs font-medium text-slate-400 mb-1.5">Your unique referral code</p>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-black tracking-widest text-slate-900 font-mono">
                {profile.affiliateCode}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                Business
              </span>
            </div>
          </div>

          {/* Link row */}
          <div className="flex gap-2">
            <div className="flex-1 bg-slate-50 rounded-xl px-3 py-2.5 min-w-0">
              <p className="text-xs text-slate-500 font-mono truncate">{profile.affiliateLink}</p>
            </div>
            <button
              onClick={copyLink}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shrink-0"
            >
              {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>

          {/* Share buttons */}
          <div>
            <p className="text-xs font-medium text-slate-400 mb-2.5">Share via</p>
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={shareWhatsApp}
                className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#25D366' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.112 1.522 5.84L0 24l6.335-1.493A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.89 0-3.663-.518-5.176-1.418l-.371-.22-3.853.908.972-3.741-.242-.386A9.96 9.96 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                  </svg>
                </div>
                <span className="text-slate-600 text-[11px] font-medium">WhatsApp</span>
              </button>

              <button
                onClick={shareEmail}
                className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-indigo-500">
                  <Mail size={18} className="text-white" />
                </div>
                <span className="text-slate-600 text-[11px] font-medium">Email</span>
              </button>

              <button
                onClick={shareSMS}
                className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#34C759' }}>
                  <MessageSquare size={18} className="text-white" />
                </div>
                <span className="text-slate-600 text-[11px] font-medium">SMS</span>
              </button>

              <button
                onClick={() => setShowQR(true)}
                className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-800">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                    <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
                    <rect x="3" y="14" width="7" height="7" rx="1"/>
                    <path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3"/>
                  </svg>
                </div>
                <span className="text-slate-600 text-[11px] font-medium">QR Code</span>
              </button>
            </div>
          </div>

          {/* Share native (mobile) */}
          <button
            onClick={shareNative}
            className="w-full py-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors"
          >
            <Share2 size={15} />
            Share link
          </button>
        </div>
      )}

      {/* How it works */}
      <div className="bg-slate-900 rounded-2xl p-5 space-y-4">
        <p className="text-white font-semibold text-sm">How it works</p>
        {[
          { n: '1', t: 'Share your link', d: 'Send your unique referral link to potential business users via WhatsApp, email, or SMS.' },
          { n: '2', t: 'They create a personal account first', d: 'They sign up for a lifestyle.money personal wallet using your link — your referral is saved automatically at this step.' },
          { n: '3', t: 'They open a business account', d: 'Once they register their business on lifestyle.money, your referral is attributed to your business.' },
          { n: '4', t: 'You earn 5% — forever', d: 'You receive 5% of all platform fees paid by every business you refer, credited to your business account.' },
        ].map(({ n, t, d }) => (
          <div key={n} className="flex gap-3">
            <div className="w-6 h-6 rounded-full bg-amber-500 flex items-center justify-center shrink-0 text-white text-[11px] font-bold mt-0.5">{n}</div>
            <div>
              <p className="text-white text-sm font-semibold">{t}</p>
              <p className="text-slate-400 text-xs mt-0.5 leading-relaxed">{d}</p>
            </div>
          </div>
        ))}

      </div>

      {/* Tabs */}
      <div className="bg-slate-100 rounded-2xl p-1 flex gap-1">
        {(['referrals', 'earnings'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            {tab === 'referrals' ? `Businesses (${referrals.length})` : `Earnings (${commissions.length})`}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'referrals' && (
        <div className="space-y-2">
          {referrals.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <Building2 size={32} className="text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-500">No referrals yet</p>
              <p className="text-xs text-slate-400 mt-1">Share your link to get started</p>
            </div>
          ) : (
            referrals.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                  <span className="text-amber-700 font-bold text-sm">
                    {r.referredBusinessName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{r.referredBusinessName}</p>
                  <p className="text-xs text-slate-400">{r.referredEmail} · Joined {fmtDate(r.referredAt)}</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${r.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                  {r.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'earnings' && (
        <div className="space-y-2">
          {commissions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-500">No commissions yet</p>
              <p className="text-xs text-slate-400 mt-1">Commissions are earned when your referrals make payments</p>
            </div>
          ) : (
            commissions.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                    <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Commission earned</p>
                  <p className="text-xs text-slate-400">
                    {fmtDate(c.createdAt)} · 5% of {fmtGbp(c.feeMinorUnits)} fee
                    {c.referredBusinessId.startsWith('personal:') && (
                      <span className="ml-1 text-indigo-500">(personal account)</span>
                    )}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-green-600 font-bold text-sm">+{fmtGbp(c.commissionMinorUnits)}</p>
                  <span className={`text-xs font-medium ${c.status === 'paid' ? 'text-slate-400' : 'text-amber-600'}`}>
                    {c.status === 'paid' ? 'Paid' : 'Credited'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* QR modal */}
      {showQR && profile && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end"
          style={{ background: 'rgba(0,0,0,0.6)' }}
          onClick={() => setShowQR(false)}
        >
          <div className="bg-white rounded-t-3xl p-6 pb-10" onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-5" />
            <h2 className="text-center text-lg font-bold text-slate-900 mb-1">Referral QR Code</h2>
            <p className="text-center text-xs text-slate-400 mb-1">
              Scan to sign up for Lifestyle Money with your referral code
            </p>
            <p className="text-center text-xs font-semibold text-amber-600 mb-5">
              Sent as: {profile.businessName}
            </p>

            <div className="flex justify-center mb-5">
              <div className="p-3 rounded-2xl bg-white shadow-lg border border-slate-100">
                <QRCodeSVG value={profile.affiliateLink} size={200} level="H" includeMargin />
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl px-3 py-2.5 flex items-center gap-2 mb-4">
              <span className="text-xs text-slate-500 font-mono truncate flex-1">{profile.affiliateLink}</span>
              <button onClick={copyLink} className="text-xs font-semibold text-amber-600 shrink-0">
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>

            <button
              onClick={() => setShowQR(false)}
              className="w-full py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-semibold text-sm"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
