'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Building2, Eye, EyeOff, ArrowRight, Loader2, User, Briefcase, Building, Info, Users } from 'lucide-react';
import type { ComplianceTier } from '@/types/business';

type Mode = 'login' | 'register';

interface TierOption {
  value: ComplianceTier;
  label: string;
  description: string;
  icon: React.ReactNode;
  accentClass: string;
  selectedClass: string;
}

const TIER_OPTIONS: TierOption[] = [
  {
    value: 'sole_trader',
    label: 'Sole Trader',
    description: 'Individual trading under their own name — personal wallet required',
    icon: <User size={20} />,
    accentClass: 'text-emerald-600',
    selectedClass: 'border-emerald-500 bg-emerald-50',
  },
  {
    value: 'sme',
    label: 'SME',
    description: 'Small or medium-sized business with a registered company number',
    icon: <Briefcase size={20} />,
    accentClass: 'text-blue-600',
    selectedClass: 'border-blue-500 bg-blue-50',
  },
  {
    value: 'corporate',
    label: 'Corporate',
    description: 'Large company or group entity with a registered company number',
    icon: <Building size={20} />,
    accentClass: 'text-purple-600',
    selectedClass: 'border-purple-500 bg-purple-50',
  },
];

export default function BusinessLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [referrerName, setReferrerName] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('ref');
    if (code && code.startsWith('BIZ-')) {
      setReferralCode(code);
      setMode('register');
      fetch(`/api/affiliate/ref-info?code=${encodeURIComponent(code)}`)
        .then(r => r.json())
        .then(d => { if (d.found && d.displayName) setReferrerName(d.displayName); })
        .catch(() => {});
    }
  }, []);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [complianceTier, setComplianceTier] = useState<ComplianceTier>('sme');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [walletUserId, setWalletUserId] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  // SME / Corporate extras
  const [companyNumber, setCompanyNumber] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [regAddrLine1, setRegAddrLine1] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPostcode, setRegPostcode] = useState('');
  const [sameAddress, setSameAddress] = useState(true);

  const isOrgTier = complianceTier === 'sme' || complianceTier === 'corporate';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/business/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      router.push('/business/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const registeredAddress = isOrgTier
        ? sameAddress
          ? { line1: addressLine1, city, postcode, country: 'GB' }
          : { line1: regAddrLine1, city: regCity, postcode: regPostcode, country: 'GB' }
        : undefined;

      const res = await fetch('/api/business/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          complianceTier,
          businessType: complianceTier === 'sole_trader' ? 'sole_trader' : 'limited_company',
          companyNumber: isOrgTier ? companyNumber || undefined : undefined,
          taxCode: isOrgTier ? taxCode || undefined : undefined,
          registeredAddress,
          email,
          password,
          phone,
          walletUserId,
          approvalPhoneNumber: phone,
          address: { line1: addressLine1, city, postcode, country: 'GB' },
          ...(referralCode ? { referralCode } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      router.push('/business/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-lg">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-slate-900 p-8 text-center">
            <div className="w-14 h-14 bg-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Building2 size={28} className="text-slate-900" />
            </div>
            <h1 className="text-white text-2xl font-bold">lifestyle.money</h1>
            <p className="text-slate-400 text-sm mt-1">Business Portal</p>
          </div>

          <div className="p-8">
            {/* Mode toggle */}
            <div className="flex bg-slate-100 rounded-lg p-1 mb-6">
              <button
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => { setMode('register'); setError(''); }}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={mode === 'login' ? handleLogin : handleRegister} className="space-y-4">
              {mode === 'register' && referrerName && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-amber-300 bg-amber-50">
                  <span className="text-xl">🏢</span>
                  <div>
                    <p className="text-sm font-semibold text-amber-900">Referred by {referrerName}</p>
                    <p className="text-xs text-amber-700">You&apos;ve been invited to Lifestyle Money Business</p>
                  </div>
                </div>
              )}
              {mode === 'register' && (
                <>
                  {/* ── Tier selector ────────────────────────────── */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-2">Account Type</label>
                    <div className="grid grid-cols-3 gap-2">
                      {TIER_OPTIONS.map((t) => (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => setComplianceTier(t.value)}
                          className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center ${
                            complianceTier === t.value
                              ? `${t.selectedClass} ${t.accentClass}`
                              : 'border-slate-200 text-slate-500 hover:border-slate-300'
                          }`}
                        >
                          <span className={complianceTier === t.value ? t.accentClass : 'text-slate-400'}>
                            {t.icon}
                          </span>
                          <span className="text-xs font-semibold leading-tight">{t.label}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5">
                      {TIER_OPTIONS.find((t) => t.value === complianceTier)?.description}
                    </p>
                  </div>

                  {/* ── Business name ─────────────────────────────── */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {complianceTier === 'sole_trader' ? 'Trading Name' : 'Business Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder={complianceTier === 'sole_trader' ? 'e.g. Jane Smith Consulting' : 'Acme Ltd'}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>

                  {/* ── Sole trader: personal account required notice ── */}
                  {complianceTier === 'sole_trader' && (
                    <div className="flex gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <Info size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-xs text-emerald-800">
                        A <strong>personal lifestyle.money wallet</strong> is required before opening a Sole Trader account. Your Wallet ID links this business to your personal identity verification.
                      </p>
                    </div>
                  )}

                  {/* ── SME / Corporate extra fields ─────────────── */}
                  {isOrgTier && (
                    <div className="space-y-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Company Details</p>
                        <div className="flex items-center gap-1.5 text-blue-600">
                          <Users size={13} />
                          <span className="text-xs font-medium">Multi-signatory payments supported</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Company Number <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required={isOrgTier}
                            value={companyNumber}
                            onChange={(e) => setCompanyNumber(e.target.value)}
                            placeholder="12345678"
                            className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                          />
                          <p className="text-xs text-slate-400 mt-1">Verified via Companies House</p>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Tax Code / UTR <span className="text-slate-400 font-normal">(optional)</span>
                          </label>
                          <input
                            type="text"
                            value={taxCode}
                            onChange={(e) => setTaxCode(e.target.value)}
                            placeholder="GB123456789"
                            className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Registered Address <span className="text-slate-400 font-normal">(optional)</span>
                        </label>
                        <label className="flex items-center gap-2 text-xs text-slate-500 mb-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sameAddress}
                            onChange={(e) => setSameAddress(e.target.checked)}
                            className="rounded"
                          />
                          Same as trading address
                        </label>
                        {!sameAddress && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={regAddrLine1}
                              onChange={(e) => setRegAddrLine1(e.target.value)}
                              placeholder="Registered address line 1"
                              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={regCity}
                                onChange={(e) => setRegCity(e.target.value)}
                                placeholder="City"
                                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                              />
                              <input
                                type="text"
                                value={regPostcode}
                                onChange={(e) => setRegPostcode(e.target.value)}
                                placeholder="Postcode"
                                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── Contact ───────────────────────────────────── */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+44 7700 900000"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>

                  {/* ── Wallet link ───────────────────────────────── */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {complianceTier === 'sole_trader' ? (
                        <>Personal Wallet ID <span className="text-red-500">*</span></>
                      ) : (
                        <>Primary Wallet Owner ID <span className="text-slate-400 font-normal">(optional)</span></>
                      )}
                    </label>
                    <input
                      type="text"
                      required={complianceTier === 'sole_trader'}
                      value={walletUserId}
                      onChange={(e) => setWalletUserId(e.target.value)}
                      placeholder="lm-xxxxxxxx"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 font-mono"
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      {complianceTier === 'sole_trader'
                        ? 'Must match your existing personal wallet account'
                        : 'Link a personal wallet for payment approvals — can be added later'}
                    </p>
                  </div>

                  {/* ── Trading address ───────────────────────────── */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {isOrgTier ? 'Trading Address' : 'Address'}
                    </label>
                    <div className="space-y-2">
                      <input
                        type="text"
                        required
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        placeholder="123 High Street"
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="City"
                          className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <input
                          type="text"
                          required
                          value={postcode}
                          onChange={(e) => setPostcode(e.target.value)}
                          placeholder="Postcode"
                          className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="accounts@business.com"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3 py-2.5 pr-10 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-slate-900 font-semibold py-3 rounded-lg transition-colors text-sm"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    {mode === 'login' ? 'Sign In' : 'Create Business Account'}
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-100 text-center">
              <Link href="/dashboard" className="text-xs text-slate-400 hover:text-slate-600 transition-colors">
                Back to personal wallet
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
