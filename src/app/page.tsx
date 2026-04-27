'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

type View = 'landing' | 'login' | 'register';

export default function Home() {
  const [view, setView] = useState<View>('landing');
  const [refCode, setRefCode] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('ref');
    if (code) {
      if (code.startsWith('BIZ-')) {
        // Business referral link — send them to business registration
        window.location.replace(`/business/login?ref=${encodeURIComponent(code)}`);
      } else {
        setRefCode(code);
      }
    }
  }, []);

  if (view === 'login')    return <LoginView    onBack={() => setView('landing')} />;
  if (view === 'register') return <RegisterView onBack={() => setView('landing')} referralCode={refCode} />;
  return <LandingView onSignUp={() => setView('register')} onLogIn={() => setView('login')} />;
}

/* ─── Landing ──────────────────────────────────────────────────────────────── */

function LandingView({ onSignUp, onLogIn }: { onSignUp: () => void; onLogIn: () => void }) {
  return (
    <div className="app-shell flex flex-col min-h-screen">
      <div className="flex-1 flex flex-col px-6 pt-16 pb-8">

        {/* Logo */}
        <div className="flex justify-center mb-10">
          <LifeStyleLogo />
        </div>

        {/* Headline */}
        <div className="text-center mb-8">
          <h1 className="text-[1.75rem] font-bold text-gray-900 leading-tight mb-2">Your Digital Wallet</h1>
          <p className="text-gray-500 text-[0.9375rem]">Pay anywhere, anytime with Lifestyle Money</p>
        </div>

        {/* Feature card */}
        <div className="surface p-5 mb-8">
          {[
            'Hold GBP and EUR',
            'Pay with QR codes',
            'Discover partner merchants',
            'Secure and verified',
          ].map((feat) => (
            <div key={feat} className="flex items-center gap-3 py-2.5">
              <span className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(245,166,35,0.15)' }}>
                <svg width="12" height="9" viewBox="0 0 12 9" fill="none">
                  <path d="M1 4.5L4 7.5L11 1" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </span>
              <span className="text-gray-800 text-[0.9375rem]">{feat}</span>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="space-y-3 mt-auto">
          <button className="btn-primary" onClick={onSignUp}>Sign Up</button>
          <button className="btn-secondary" onClick={onLogIn}>Log In</button>
          <p className="text-center text-xs text-gray-400 pt-1">
            By continuing, you agree to our{' '}
            <span className="text-brand-600 font-medium">Terms of Service</span>
            {' '}and{' '}
            <span className="text-brand-600 font-medium">Privacy Policy</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ─── Login ─────────────────────────────────────────────────────────────────── */

function LoginView({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [email, setEmail]     = useState('');
  const [pass, setPass]       = useState('');
  const [showPass, setShow]   = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res  = await fetch('/api/wallet/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      router.push('/dashboard');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell flex flex-col min-h-screen">
      <div className="px-5 pt-10 pb-8">
        <div className="flex items-center gap-3 mb-8">
          <button onClick={onBack}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-white shadow-card">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M11 13L7 9L11 5" stroke="#1A1A1A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <LifeStyleLogo small />
        </div>

        <div className="surface p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Welcome Back</h1>
          <p className="text-gray-500 text-sm mb-6">Log in to your Lifestyle Money account</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <input className="input-field" type="email" placeholder="your.email@example.com"
                value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <div style={{ position: 'relative' }}>
                <input className="input-field"
                  style={{ paddingRight: '3rem' }}
                  type={showPass ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={pass} onChange={(e) => setPass(e.target.value)} required />
                <button type="button" onClick={() => setShow(!showPass)}
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                  <EyeIcon open={showPass} />
                </button>
              </div>
            </div>
            <button type="button" className="text-brand-600 text-sm font-medium">
              Forgot password?
            </button>
            <button type="submit" className="btn-primary !mt-4" disabled={loading}>
              {loading
                ? <Spinner label="Logging in…" />
                : 'Log In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ─── Register / KYC ──────────────────────────────────────────────────────── */

interface ReferrerInfo {
  found: boolean;
  type?: 'business' | 'personal';
  displayName?: string | null;
}

function RegisterView({ onBack, referralCode }: { onBack: () => void; referralCode: string | null }) {
  const router = useRouter();
  const [step, setStep]   = useState(1);
  const [loading, setLoading] = useState(false);
  const [referrer, setReferrer] = useState<ReferrerInfo | null>(null);
  const [f, setF] = useState({
    firstName: '', lastName: '', email: '',
    phone: '', dob: '', password: '', confirm: '',
  });
  const upd = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!referralCode) return;
    fetch(`/api/affiliate/ref-info?code=${encodeURIComponent(referralCode)}`)
      .then((r) => r.json())
      .then((d: ReferrerInfo) => setReferrer(d))
      .catch(() => {});
  }, [referralCode]);

  const submit = async () => {
    if (f.password !== f.confirm) { toast.error('Passwords do not match'); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/wallet/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: f.firstName, lastName: f.lastName,
          email: f.email, phone: f.phone, dob: f.dob, password: f.password,
          ...(referralCode ? { referralCode } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      router.push('/onboarding');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell flex flex-col min-h-screen">
      <div className="px-5 pt-10 pb-8">

        {/* Shield icon */}
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-full bg-violet-100 flex items-center justify-center">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
              <path d="M13 3L4 7v5c0 5.25 3.85 10.16 9 11.38C18.15 22.16 22 17.25 22 12V7L13 3z"
                stroke="#7C3AED" strokeWidth="1.8" fill="rgba(124,58,237,0.12)"/>
              <path d="M9 13l3 3 5-5" stroke="#7C3AED" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 text-center mb-1">Welcome to Lifestyle Money</h1>
        <p className="text-gray-500 text-sm text-center mb-5">Complete your KYC verification to get started</p>

        {/* Referral banner */}
        {referrer?.found && (
          <div className="mb-4 rounded-xl border px-4 py-3 flex items-center gap-3"
            style={{
              background: referrer.type === 'business' ? 'rgba(245,166,35,0.08)' : 'rgba(124,58,237,0.07)',
              borderColor: referrer.type === 'business' ? '#F5A623' : '#7C3AED',
            }}>
            <span className="text-xl">{referrer.type === 'business' ? '🏢' : '👋'}</span>
            <div>
              {referrer.type === 'business' && referrer.displayName ? (
                <>
                  <p className="text-sm font-semibold" style={{ color: '#92400e' }}>
                    Referred by {referrer.displayName}
                  </p>
                  <p className="text-xs" style={{ color: '#b45309' }}>
                    You&apos;ve been invited to Lifestyle Money by {referrer.displayName}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-violet-800">Referred by a friend</p>
                  <p className="text-xs text-violet-600">You&apos;ve been invited to Lifestyle Money</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Progress */}
        <div className="mb-5">
          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-gray-900 rounded-full transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }} />
          </div>
          <p className="text-center text-xs text-gray-500 mt-1.5">Step {step} of 4</p>
        </div>

        {/* Card */}
        <div className="surface p-5">

          {step === 1 && (
            <div className="space-y-4">
              <KycSectionHeader icon="person" title="Personal Information" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">First Name</label>
                  <input className="input-field" placeholder="John"
                    value={f.firstName} onChange={(e) => upd('firstName', e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Last Name</label>
                  <input className="input-field" placeholder="Smith"
                    value={f.lastName} onChange={(e) => upd('lastName', e.target.value)} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
                <input className="input-field" type="email" placeholder="john.smith@example.com"
                  value={f.email} onChange={(e) => upd('email', e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone Number</label>
                <input className="input-field" type="tel" placeholder="+44 7700 900000"
                  value={f.phone} onChange={(e) => upd('phone', e.target.value)} />
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                    <path d="M7.5 1.5a6 6 0 100 12 6 6 0 000-12z" stroke="#F5A623" strokeWidth="1.4"/>
                    <path d="M7.5 6.5v4M7.5 4.5v.5" stroke="#F5A623" strokeWidth="1.4" strokeLinecap="round"/>
                  </svg>
                  <span className="text-sm font-semibold text-amber-700">Age Verification (18+)</span>
                </div>
                <input className="input-field bg-white" type="date"
                  value={f.dob} onChange={(e) => upd('dob', e.target.value)} />
                <p className="text-xs text-amber-600 mt-1.5">You must be 18 or older to use Lifestyle Money</p>
              </div>
              <button className="btn-primary" onClick={() => setStep(2)}>Continue</button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <KycSectionHeader icon="lock" title="Account Security" />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Create Password</label>
                <input className="input-field" type="password" placeholder="Min. 8 characters"
                  value={f.password} onChange={(e) => upd('password', e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password</label>
                <input className="input-field" type="password" placeholder="Repeat password"
                  value={f.confirm} onChange={(e) => upd('confirm', e.target.value)} />
              </div>
              <button className="btn-primary" onClick={() => setStep(3)}>Continue</button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <KycSectionHeader icon="shield" title="Identity Verification" />
              <div className="bg-gray-50 rounded-xl p-5 text-center space-y-3">
                <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto"
                  style={{ background: 'rgba(245,166,35,0.12)' }}>
                  <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                    <rect x="5" y="8" width="22" height="16" rx="2.5" stroke="#F5A623" strokeWidth="1.8"/>
                    <path d="M9 14h14M9 19h9" stroke="#F5A623" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </div>
                <p className="text-gray-700 font-medium text-sm">Verify your identity with SumSub</p>
                <p className="text-gray-500 text-xs">A quick identity check to keep your account secure</p>
              </div>
              <button className="btn-primary" onClick={() => setStep(4)}>Start Verification</button>
              <button className="btn-secondary" onClick={() => setStep(4)}>Skip for now</button>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-center py-2">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                  <path d="M7 16l6 6 12-12" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900">All Set!</h2>
              <p className="text-gray-500 text-sm">Your account has been created. Welcome to Lifestyle Money.</p>
              <button className="btn-primary" onClick={submit} disabled={loading}>
                {loading ? <Spinner label="Setting up wallet…" /> : 'Go to my Wallet'}
              </button>
            </div>
          )}
        </div>

        {step < 4 && (
          <button onClick={step === 1 ? onBack : () => setStep(step - 1)}
            className="w-full text-center text-sm text-gray-400 mt-4 py-2">
            ← Back
          </button>
        )}
      </div>
    </div>
  );
}

/* ─── Shared components ─────────────────────────────────────────────────────── */

function LifeStyleLogo({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`font-bold text-brand-500 ${small ? 'text-2xl' : 'text-[2.6rem]'}`}
      style={{ fontFamily: "'Georgia', 'Times New Roman', serif", letterSpacing: '-0.02em' }}
    >
      <em style={{ fontStyle: 'italic', fontWeight: 400 }}>Life</em>
      <span style={{ fontStyle: 'normal', fontWeight: 700 }}>S</span>
      <em style={{ fontStyle: 'italic', fontWeight: 400 }}>tyle</em>
    </span>
  );
}

function KycSectionHeader({ icon, title }: { icon: string; title: string }) {
  const icons: Record<string, React.ReactNode> = {
    person: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M8 2a3 3 0 100 6 3 3 0 000-6z" fill="#7C3AED" fillOpacity="0.8"/>
        <path d="M3 14c0-2.761 2.239-5 5-5s5 2.239 5 5" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
    lock: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="#F5A623" strokeWidth="1.5"/>
        <path d="M5 7V5a3 3 0 016 0v2" stroke="#F5A623" strokeWidth="1.5"/>
      </svg>
    ),
    shield: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M8 2L3 4.5v3.5c0 3 2 5 5 5.5 3-.5 5-2.5 5-5.5V4.5L8 2z"
          stroke="#F5A623" strokeWidth="1.5"/>
      </svg>
    ),
  };
  return (
    <div className="flex items-center gap-2 mb-2">
      {icons[icon]}
      <h2 className="font-bold text-gray-900">{title}</h2>
    </div>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M2 10s3.2-6 8-6 8 6 8 6-3.2 6-8 6-8-6-8-6z" stroke="currentColor" strokeWidth="1.5"/>
      <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M3 3l14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M2 10s3.2-6 8-6 8 6 8 6-3.2 6-8 6-8-6-8-6z" stroke="currentColor" strokeWidth="1.5"/>
      <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
  );
}

function Spinner({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-2 justify-center">
      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
      {label}
    </span>
  );
}
