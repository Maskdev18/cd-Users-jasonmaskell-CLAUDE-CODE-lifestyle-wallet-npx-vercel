'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import type { AffiliateProfile, AffiliateReferral, AffiliateCommission } from '@/types/affiliate';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtGbp(minorUnits: number) {
  return `£${(minorUnits / 100).toFixed(2)}`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 flex-1 min-w-0">
      <p className="text-white/70 text-xs font-medium mb-1">{label}</p>
      <p className="text-white text-xl font-bold">{value}</p>
      {sub && <p className="text-white/60 text-xs mt-0.5">{sub}</p>}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ReferralsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<AffiliateProfile | null>(null);
  const [referrals, setReferrals] = useState<AffiliateReferral[]>([]);
  const [commissions, setCommissions] = useState<AffiliateCommission[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'referrals' | 'earnings'>('overview');
  const [loading, setLoading] = useState(true);
  const [showQR, setShowQR] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  function shareViaEmail(link: string) {
    const subject = encodeURIComponent('Join me on lifestyle.money');
    const body = encodeURIComponent(
      `Hey! I've been using lifestyle.money for payments and thought you'd love it.\n\nSign up with my link and we both benefit:\n${link}`
    );
    window.open(`mailto:?subject=${subject}&body=${body}`, '_self');
  }

  function shareViaSMS(link: string) {
    const body = encodeURIComponent(
      `Hey! Sign up to lifestyle.money using my referral link: ${link}`
    );
    window.open(`sms:?body=${body}`, '_self');
  }

  function shareViaWhatsApp(link: string) {
    const text = encodeURIComponent(
      `Hey! I use lifestyle.money for payments — sign up with my link and we both benefit: ${link}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }

  useEffect(() => {
    async function load() {
      try {
        // Profile is required — redirect to login if not authenticated
        const profileRes = await fetch('/api/affiliate/profile');
        if (profileRes.status === 401) {
          router.replace('/');
          return;
        }
        const profileData = await profileRes.json();
        if (profileData.profile) {
          setProfile(profileData.profile);
        } else {
          setApiError(profileData.error ?? `API returned status ${profileRes.status}`);
        }

        // Referrals and commissions are best-effort
        const [refData, comData] = await Promise.all([
          fetch('/api/affiliate/referrals').then((r) => r.json()).catch(() => ({})),
          fetch('/api/affiliate/commissions').then((r) => r.json()).catch(() => ({})),
        ]);
        if (refData.referrals) setReferrals(refData.referrals);
        if (comData.commissions) setCommissions(comData.commissions);
      } catch {
        toast.error('Could not load affiliate data');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router]);

  async function copyLink() {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.affiliateLink);
      toast.success('Link copied!');
    } catch {
      toast.error('Could not copy link');
    }
  }

  async function shareLink() {
    if (!profile) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on lifestyle.money',
          text: 'I use lifestyle.money for payments — sign up with my link and we both benefit!',
          url: profile.affiliateLink,
        });
      } catch {}
    } else {
      copyLink();
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)' }}>
        <div className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24" style={{ background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)' }}>

      {/* Header */}
      <div className="px-5 pt-12 pb-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => router.back()}
            className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center border border-white/20"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8l5 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div>
            <h1 className="text-xl font-bold text-white">Refer & Earn</h1>
            <p className="text-white/60 text-xs">Earn 5% of fees from every friend you invite</p>
          </div>
        </div>

        {/* Stats row */}
        {profile && (
          <div className="flex gap-3">
            <StatCard label="Total Earned" value={fmtGbp(profile.totalEarnedMinorUnits)} sub="lifetime" />
            <StatCard label="Pending" value={fmtGbp(profile.pendingMinorUnits)} sub="awaiting payout" />
            <StatCard label="Referrals" value={String(profile.totalReferrals)} sub="friends invited" />
          </div>
        )}
      </div>

      {/* API error state */}
      {!profile && apiError && (
        <div className="mx-5 mb-5 bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-700 text-sm font-semibold mb-1">Could not load your referral profile</p>
          <p className="text-red-500 text-xs font-mono">{apiError}</p>
        </div>
      )}

      {/* Referral link card */}
      {profile && (
        <div className="mx-5 mb-5 bg-white rounded-3xl p-5">
          <p className="text-gray-500 text-xs font-medium mb-1">Your unique referral code</p>
          <div className="flex items-center gap-2 mb-4">
            <span className="text-2xl font-black tracking-widest text-gray-900">{profile.affiliateCode}</span>
          </div>

          <div className="bg-gray-50 rounded-xl px-3 py-2.5 flex items-center gap-2 mb-4">
            <span className="flex-1 text-xs text-gray-600 truncate font-mono">{profile.affiliateLink}</span>
            <button
              onClick={copyLink}
              className="text-xs font-semibold text-indigo-600 flex-shrink-0"
            >
              Copy
            </button>
          </div>

          {/* Share options grid */}
          <p className="text-gray-400 text-xs font-medium mb-3">Share via</p>
          <div className="grid grid-cols-4 gap-2">
            {/* WhatsApp */}
            <button
              onClick={() => shareViaWhatsApp(profile.affiliateLink)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-gray-100 bg-gray-50 active:bg-gray-100 transition-colors"
            >
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#25D366' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.112 1.522 5.84L0 24l6.335-1.493A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.89 0-3.663-.518-5.176-1.418l-.371-.22-3.853.908.972-3.741-.242-.386A9.96 9.96 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                </svg>
              </div>
              <span className="text-gray-600 text-[11px] font-medium">WhatsApp</span>
            </button>

            {/* SMS */}
            <button
              onClick={() => shareViaSMS(profile.affiliateLink)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-gray-100 bg-gray-50 active:bg-gray-100 transition-colors"
            >
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#34C759' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
              </div>
              <span className="text-gray-600 text-[11px] font-medium">SMS</span>
            </button>

            {/* Email */}
            <button
              onClick={() => shareViaEmail(profile.affiliateLink)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-gray-100 bg-gray-50 active:bg-gray-100 transition-colors"
            >
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#6366f1' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
              </div>
              <span className="text-gray-600 text-[11px] font-medium">Email</span>
            </button>

            {/* QR Code */}
            <button
              onClick={() => setShowQR(true)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border border-gray-100 bg-gray-50 active:bg-gray-100 transition-colors"
            >
              <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-800">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
                  <rect x="3" y="14" width="7" height="7" rx="1"/>
                  <path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3"/>
                </svg>
              </div>
              <span className="text-gray-600 text-[11px] font-medium">QR Code</span>
            </button>
          </div>
        </div>
      )}

      {/* How it works */}
      <div className="mx-5 mb-5 bg-white/10 rounded-3xl p-5 border border-white/15">
        <p className="text-white font-semibold text-sm mb-4">How it works</p>
        {[
          { step: '1', title: 'Share your link', desc: 'Send your unique link or QR code to friends' },
          { step: '2', title: 'They sign up', desc: 'Your friend creates a lifestyle.money wallet using your link' },
          { step: '3', title: 'You earn 5%', desc: 'You receive 5% of all fees paid by every account you refer — forever' },
        ].map(({ step, title, desc }) => (
          <div key={step} className="flex gap-3 mb-3 last:mb-0">
            <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center flex-shrink-0 text-white text-xs font-bold mt-0.5">{step}</div>
            <div>
              <p className="text-white text-sm font-semibold">{title}</p>
              <p className="text-white/60 text-xs">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mx-5 mb-4">
        <div className="bg-white/10 rounded-2xl p-1 flex gap-1">
          {(['referrals', 'earnings'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab ? 'bg-white text-gray-900' : 'text-white/70'
              }`}
            >
              {tab === 'referrals' ? `Friends (${referrals.length})` : `Earnings (${commissions.length})`}
            </button>
          ))}
        </div>
      </div>

      {/* QR Code modal */}
      {showQR && profile && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end"
          style={{ background: 'rgba(0,0,0,0.65)' }}
          onClick={() => setShowQR(false)}
        >
          <div
            className="bg-white rounded-t-3xl p-6 pb-10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-5" />
            <h2 className="text-center text-lg font-bold text-gray-900 mb-1">Your Referral QR Code</h2>
            <p className="text-center text-xs text-gray-400 mb-6">Friends can scan this to sign up with your code</p>

            <div className="flex justify-center mb-5">
              <div className="p-3 rounded-2xl bg-white shadow-lg border border-gray-100">
                <QRCodeSVG
                  value={profile.affiliateLink}
                  size={220}
                  level="H"
                  includeMargin
                />
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl px-4 py-2.5 flex items-center justify-between mb-4">
              <span className="text-xs text-gray-500 font-mono truncate flex-1 mr-2">{profile.affiliateLink}</span>
              <button
                onClick={copyLink}
                className="text-xs font-semibold text-indigo-600 flex-shrink-0"
              >
                Copy
              </button>
            </div>

            <button
              onClick={() => setShowQR(false)}
              className="w-full py-3.5 rounded-2xl bg-gray-100 text-gray-700 font-semibold text-sm"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Tab content */}
      <div className="mx-5">
        {activeTab === 'referrals' && (
          <div className="space-y-2">
            {referrals.length === 0 ? (
              <div className="bg-white/10 rounded-2xl p-8 text-center border border-white/10">
                <p className="text-white/50 text-sm">No referrals yet</p>
                <p className="text-white/30 text-xs mt-1">Share your link to get started</p>
              </div>
            ) : (
              referrals.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-indigo-600 font-bold text-sm">
                      {r.referredEmail.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-900 text-sm font-semibold truncate">{r.referredEmail}</p>
                    <p className="text-gray-400 text-xs">Joined {fmtDate(r.referredAt)}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${r.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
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
              <div className="bg-white/10 rounded-2xl p-8 text-center border border-white/10">
                <p className="text-white/50 text-sm">No commissions yet</p>
                <p className="text-white/30 text-xs mt-1">Commissions are earned when your referrals make payments</p>
              </div>
            ) : (
              commissions.map((c) => (
                <div key={c.id} className="bg-white rounded-2xl px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                      <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-900 text-sm font-semibold">Commission earned</p>
                    <p className="text-gray-400 text-xs">{fmtDate(c.createdAt)} · 5% of {fmtGbp(c.feeMinorUnits)} fee</p>
                  </div>
                  <div className="text-right">
                    <p className="text-green-600 font-bold text-sm">+{fmtGbp(c.commissionMinorUnits)}</p>
                    <span className={`text-xs font-medium ${c.status === 'paid' ? 'text-gray-400' : 'text-indigo-500'}`}>
                      {c.status === 'paid' ? 'Paid' : 'Credited'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
