'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

type Step = 'intro' | 'identity' | 'age_check' | 'complete';

const STEPS: Step[] = ['intro', 'identity', 'age_check', 'complete'];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep]   = useState<Step>('intro');
  const [loading, setL]   = useState(false);
  const [form, setForm]   = useState({
    dateOfBirth: '', phone: '',
    addressLine1: '', addressLine2: '',
    city: '', postcode: '',
  });

  const upd = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const submitIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setL(true);
    try {
      const res  = await fetch('/api/wallet/kyc/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStep('age_check');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setL(false);
    }
  };

  const verifyAge = async () => {
    setL(true);
    try {
      const res  = await fetch('/api/wallet/kyc/verify-age', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sandbox: true, result: 'verified' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStep('complete');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setL(false);
    }
  };

  const stepIdx = STEPS.indexOf(step);

  return (
    <div className="app-shell min-h-screen pb-8">
      {/* Progress header */}
      <div className="page-header">
        <div className="flex gap-2 mb-2">
          {STEPS.map((s, i) => (
            <div key={s} className={`h-1 flex-1 rounded-full transition-all ${i <= stepIdx ? 'bg-white' : 'bg-white/30'}`} />
          ))}
        </div>
        <p className="text-white/80 text-xs">Step {stepIdx + 1} of {STEPS.length}</p>
      </div>

      <div className="px-5 mt-6">

        {/* ── INTRO ── */}
        {step === 'intro' && (
          <div className="space-y-5">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-brand-100 flex items-center justify-center">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                  <path d="M16 3L6 8v7c0 6.3 4.3 12.2 10 13.7C21.7 27.2 26 21.3 26 15V8L16 3z"
                    fill="rgba(245,166,35,0.15)" stroke="#F5A623" strokeWidth="1.8"/>
                  <path d="M11 16l4 4 6-6" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Verify your identity</h2>
              <p className="text-gray-500 text-sm leading-relaxed">
                To keep your wallet safe and comply with UK/EU regulations, we need to verify who you are. This takes about 2 minutes.
              </p>
            </div>
            <div className="surface p-4 space-y-3">
              {[
                { icon: '📋', text: 'Basic personal details' },
                { icon: '🔞', text: 'Age verification (18+)' },
                { icon: '🔒', text: 'Your data is encrypted and GDPR compliant' },
              ].map(({ icon, text }) => (
                <div key={text} className="flex items-center gap-3 text-sm text-gray-700">
                  <span className="text-base">{icon}</span>
                  <span>{text}</span>
                </div>
              ))}
            </div>
            <button className="btn-primary" onClick={() => setStep('identity')}>
              Begin Verification
            </button>
          </div>
        )}

        {/* ── IDENTITY ── */}
        {step === 'identity' && (
          <form onSubmit={submitIdentity} className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Personal details</h2>
              <p className="text-gray-500 text-sm">Used for identity verification only</p>
            </div>

            <div className="surface p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Date of Birth</label>
                <input name="dateOfBirth" type="date" required className="input-field"
                  value={form.dateOfBirth} onChange={upd}
                  max={new Date(Date.now() - 18 * 365.25 * 86400000).toISOString().split('T')[0]} />
                <p className="text-xs text-gray-400 mt-1">You must be 18 or over to open a wallet</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Mobile Number</label>
                <input name="phone" type="tel" required placeholder="+44 7XXX XXXXXX"
                  className="input-field" value={form.phone} onChange={upd} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Address Line 1</label>
                <input name="addressLine1" type="text" required placeholder="123 High Street"
                  className="input-field" value={form.addressLine1} onChange={upd} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Address Line 2 <span className="text-gray-400">(optional)</span></label>
                <input name="addressLine2" type="text" placeholder="Apartment, suite…"
                  className="input-field" value={form.addressLine2} onChange={upd} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">City</label>
                  <input name="city" type="text" required placeholder="London"
                    className="input-field" value={form.city} onChange={upd} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Postcode</label>
                  <input name="postcode" type="text" required placeholder="SW1A 1AA"
                    className="input-field" value={form.postcode} onChange={upd} />
                </div>
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading
                ? <span className="flex items-center gap-2 justify-center"><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Saving…</span>
                : 'Continue to Age Verification'}
            </button>
          </form>
        )}

        {/* ── AGE CHECK ── */}
        {step === 'age_check' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Age verification</h2>
              <p className="text-gray-500 text-sm">Quick and secure — powered by SumSub</p>
            </div>

            <div className="surface p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-brand-100 flex items-center justify-center mx-auto">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                  <path d="M16 4a12 12 0 100 24A12 12 0 0016 4z" stroke="#F5A623" strokeWidth="1.8"/>
                  <path d="M16 10v6l4 2" stroke="#F5A623" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Confirm you are 18+</h3>
              <p className="text-gray-500 text-sm leading-relaxed">
                We use SumSub to verify your age. No sensitive documents are stored on our servers.
              </p>
              <div className="rounded-xl p-4 text-left space-y-2 bg-amber-50 border border-amber-100">
                <p className="text-xs font-semibold text-amber-700">What we verify:</p>
                <ul className="text-xs text-gray-600 space-y-1 list-disc list-inside">
                  <li>You are 18 years of age or over</li>
                  <li>Your identity matches your registration details</li>
                </ul>
              </div>
            </div>

            <button className="btn-primary" onClick={verifyAge} disabled={loading}
              style={{ background: loading ? undefined : '#22C55E', boxShadow: '0 4px 14px rgba(34,197,94,0.35)' }}>
              {loading
                ? <span className="flex items-center gap-2 justify-center"><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Verifying…</span>
                : '✓ Start Age Verification'}
            </button>
            <p className="text-center text-xs text-gray-400">Sandbox mode — verification is simulated</p>
          </div>
        )}

        {/* ── COMPLETE ── */}
        {step === 'complete' && (
          <div className="text-center space-y-5">
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                <path d="M8 20l8 8 16-16" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">You&apos;re verified!</h2>
              <p className="text-gray-500 text-sm">Your wallet is now active and ready to use.</p>
            </div>
            <div className="surface p-4 text-left space-y-2.5">
              {[
                'GBP and EUR balances ready',
                'Loyalty programme enrolled (Bronze tier)',
                'QR payments enabled',
                'Virtual debit cards available',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2.5 text-sm text-gray-700">
                  <span className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4l3 3 5-6" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </span>
                  {item}
                </div>
              ))}
            </div>
            <button className="btn-primary" onClick={() => router.push('/dashboard')}>
              Open My Wallet →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
