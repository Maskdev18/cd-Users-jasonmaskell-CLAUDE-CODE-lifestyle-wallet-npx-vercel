'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

// ─── Types ─────────────────────────────────────────────────────────────────────

type Section = 'main' | 'personalDetails' | 'settings' | 'privacy' | 'notifications' | 'legal' | 'closeAccount' | 'taxResidency' | 'switchAccount' | 'addAccount' | 'statements';

// ─── Sub-components ────────────────────────────────────────────────────────────

function BackHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-3 px-5 pt-12 pb-4">
      <button onClick={onBack}
        className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 border border-white/30">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M10 3L5 8l5 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      <h1 className="text-xl font-bold text-white">{title}</h1>
    </div>
  );
}

function SettingsRow({
  icon, label, sublabel, onClick, rightContent, danger,
}: {
  icon: React.ReactNode;
  label: string;
  sublabel?: string;
  onClick?: () => void;
  rightContent?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      className="w-full flex items-center gap-3 px-5 py-4 bg-white border-b border-gray-50 active:bg-gray-50 transition-colors text-left"
      onClick={onClick}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${danger ? 'bg-red-50' : 'bg-gray-100'}`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`font-medium text-sm ${danger ? 'text-red-600' : 'text-gray-900'}`}>{label}</p>
        {sublabel && <p className="text-xs text-gray-400 mt-0.5 truncate">{sublabel}</p>}
      </div>
      {rightContent ?? (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="flex-shrink-0 text-gray-400">
          <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      )}
    </button>
  );
}

function Toggle({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={`w-11 h-6 rounded-full transition-colors flex-shrink-0 ${enabled ? 'bg-brand-500' : 'bg-gray-200'}`}
      style={{ background: enabled ? '#F5A623' : undefined }}
    >
      <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform mx-0.5 ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  );
}

// ─── Sections ─────────────────────────────────────────────────────────────────

function PersonalDetails({ onBack }: { onBack: () => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    firstName: 'Jason',
    lastName: 'Maskell',
    email: 'jason@lifestyle.money',
    phone: '+44 7700 900123',
    addressLine1: '12 Mayfair Street',
    addressLine2: '',
    city: 'London',
    postcode: 'W1K 1AB',
    country: 'United Kingdom',
  });

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Personal Details" onBack={onBack} />
      </div>

      <div className="px-5 pt-5 pb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Your Information</p>
        <button onClick={() => setEditing(e => !e)}
          className="text-sm font-semibold px-3 py-1 rounded-lg"
          style={{ color: '#F5A623', background: 'rgba(245,166,35,0.1)' }}>
          {editing ? 'Save' : 'Edit'}
        </button>
      </div>

      <div className="bg-white mx-5 rounded-2xl border border-gray-100 overflow-hidden mb-4">
        {[
          { label: 'First Name', key: 'firstName' as const },
          { label: 'Last Name', key: 'lastName' as const },
          { label: 'Email', key: 'email' as const },
          { label: 'Phone', key: 'phone' as const },
        ].map((field, i) => (
          <div key={field.key} className={`px-4 py-3.5 ${i > 0 ? 'border-t border-gray-50' : ''}`}>
            <p className="text-xs text-gray-400 mb-1">{field.label}</p>
            {editing ? (
              <input
                className="w-full text-sm font-medium text-gray-900 outline-none border-b border-brand-300 pb-0.5 bg-transparent"
                value={form[field.key]}
                onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                style={{ borderBottomColor: '#F5A623' }}
              />
            ) : (
              <p className="text-sm font-medium text-gray-900">{form[field.key]}</p>
            )}
          </div>
        ))}
      </div>

      <p className="px-5 mb-3 text-sm font-semibold text-gray-500 uppercase tracking-wide">Address</p>
      <div className="bg-white mx-5 rounded-2xl border border-gray-100 overflow-hidden mb-8">
        {[
          { label: 'Address Line 1', key: 'addressLine1' as const },
          { label: 'Address Line 2', key: 'addressLine2' as const },
          { label: 'City', key: 'city' as const },
          { label: 'Postcode', key: 'postcode' as const },
          { label: 'Country', key: 'country' as const },
        ].map((field, i) => (
          <div key={field.key} className={`px-4 py-3.5 ${i > 0 ? 'border-t border-gray-50' : ''}`}>
            <p className="text-xs text-gray-400 mb-1">{field.label}</p>
            {editing ? (
              <input
                className="w-full text-sm font-medium text-gray-900 outline-none bg-transparent"
                value={form[field.key]}
                onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                style={{ borderBottomColor: '#F5A623', borderBottom: '1px solid #F5A623' }}
              />
            ) : (
              <p className="text-sm font-medium text-gray-900">{form[field.key] || <span className="text-gray-300">—</span>}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TaxResidency({ onBack }: { onBack: () => void }) {
  const countries = ['United Kingdom', 'European Union', 'United States', 'Other'];
  const [selected, setSelected] = useState('United Kingdom');
  const [tin, setTin] = useState('GB-1234567890');

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Tax Residency" onBack={onBack} />
      </div>

      <div className="px-5 py-4">
        <p className="text-sm text-gray-500 leading-relaxed mb-5">
          We are required to collect tax residency information under international regulations (CRS/FATCA).
          Please ensure this information is accurate and up to date.
        </p>

        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Country of Tax Residency</p>
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden mb-4">
          {countries.map((c, i) => (
            <button key={c} onClick={() => setSelected(c)}
              className={`w-full flex items-center justify-between px-4 py-3.5 ${i > 0 ? 'border-t border-gray-50' : ''} active:bg-gray-50`}>
              <span className="text-sm font-medium text-gray-900">{c}</span>
              {selected === c && (
                <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: '#F5A623' }}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 5l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
              )}
            </button>
          ))}
        </div>

        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Tax Identification Number (TIN)</p>
        <div className="bg-white rounded-2xl border border-gray-100 px-4 py-3.5 mb-2">
          <input
            className="w-full text-sm font-medium text-gray-900 outline-none bg-transparent"
            value={tin}
            onChange={e => setTin(e.target.value)}
            placeholder="Enter your TIN"
          />
        </div>
        <p className="text-xs text-gray-400 mb-6">Your TIN is provided by your country's tax authority (e.g. HMRC in the UK).</p>

        <button className="w-full py-3.5 rounded-2xl text-white font-semibold text-sm"
          style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
          Save Tax Information
        </button>
      </div>
    </div>
  );
}

function PrivacySecurity({ onBack }: { onBack: () => void }) {
  const [biometrics, setBiometrics] = useState(true);
  const [twoFactor, setTwoFactor] = useState(true);
  const [dataSharing, setDataSharing] = useState(false);

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Privacy & Security" onBack={onBack} />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Security</p>
      <div className="bg-white border-t border-b border-gray-100">
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="3" y="8" width="12" height="9" rx="2" stroke="#6B7280" strokeWidth="1.5"/><path d="M6 8V5a3 3 0 016 0v3" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
          label="Change PIN"
          sublabel="Last changed 3 months ago"
          onClick={() => {}}
        />
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 2C6.24 2 4 4.24 4 7v1H3v8h12V8h-1V7c0-2.76-2.24-5-5-5zm0 2c1.66 0 3 1.34 3 3v1H6V7c0-1.66 1.34-3 3-3z" fill="#6B7280"/></svg>}
          label="Biometric Login"
          sublabel="Face ID / Fingerprint"
          rightContent={<Toggle enabled={biometrics} onChange={setBiometrics} />}
        />
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="2" y="3" width="14" height="10" rx="1.5" stroke="#6B7280" strokeWidth="1.5"/><path d="M6 16h6" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/><path d="M9 13v3" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
          label="Two-Factor Authentication"
          sublabel="SMS verification enabled"
          rightContent={<Toggle enabled={twoFactor} onChange={setTwoFactor} />}
        />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Privacy</p>
      <div className="bg-white border-t border-b border-gray-100">
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="6" stroke="#6B7280" strokeWidth="1.5"/><path d="M9 6v4l2.5 2.5" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
          label="Data Sharing"
          sublabel="Share anonymised spending data"
          rightContent={<Toggle enabled={dataSharing} onChange={setDataSharing} />}
        />
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 2l1.5 4.5H15l-4 2.5 1.5 4.5L9 11l-3.5 2.5L7 9 3 6.5h4.5L9 2z" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round"/></svg>}
          label="Download My Data"
          sublabel="Request a copy of your data"
          onClick={() => {}}
        />
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M14 4L4 14M4 4l10 10" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
          label="Delete Account Data"
          onClick={() => {}}
          danger
        />
      </div>
    </div>
  );
}

function NotificationsSection({ onBack }: { onBack: () => void }) {
  const [prefs, setPrefs] = useState({
    transactions: true,
    offers: true,
    security: true,
    marketing: false,
    statements: false,
    appUpdates: true,
  });
  const toggle = (k: keyof typeof prefs) => setPrefs(p => ({ ...p, [k]: !p[k] }));

  const rows: { key: keyof typeof prefs; label: string; sublabel: string }[] = [
    { key: 'transactions', label: 'Transaction Alerts',    sublabel: 'Get notified for every payment and transfer' },
    { key: 'offers',       label: 'Partner Offers',        sublabel: 'Exclusive deals from partner merchants' },
    { key: 'security',     label: 'Security Alerts',       sublabel: 'Suspicious activity and login alerts' },
    { key: 'statements',   label: 'Monthly Statements',    sublabel: 'When your statement is ready' },
    { key: 'marketing',    label: 'Marketing & Promotions', sublabel: 'News, tips and feature announcements' },
    { key: 'appUpdates',   label: 'App Updates',           sublabel: 'Reminders to update the app' },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Notifications" onBack={onBack} />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Push Notifications</p>
      <div className="bg-white border-t border-b border-gray-100">
        {rows.map(r => (
          <SettingsRow
            key={r.key}
            icon={<div className={`w-2 h-2 rounded-full ${prefs[r.key] ? '' : 'bg-gray-300'}`} style={{ background: prefs[r.key] ? '#F5A623' : undefined }} />}
            label={r.label}
            sublabel={r.sublabel}
            rightContent={<Toggle enabled={prefs[r.key]} onChange={() => toggle(r.key)} />}
          />
        ))}
      </div>
    </div>
  );
}

function LegalDocuments({ onBack }: { onBack: () => void }) {
  const docs = [
    { label: 'Terms & Conditions',         sublabel: 'Last updated Jan 2025' },
    { label: 'Privacy Policy',             sublabel: 'Last updated Jan 2025' },
    { label: 'Cookie Policy',              sublabel: 'Last updated Jan 2025' },
    { label: 'FSCS Protection Information', sublabel: 'Your money protection details' },
    { label: 'Complaints Policy',          sublabel: 'How to raise a complaint' },
    { label: 'Regulatory Information',     sublabel: 'FCA registration details' },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Legal Documents" onBack={onBack} />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Documents</p>
      <div className="bg-white border-t border-b border-gray-100">
        {docs.map(d => (
          <SettingsRow
            key={d.label}
            icon={
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M10 2H5a1 1 0 00-1 1v12a1 1 0 001 1h8a1 1 0 001-1V6l-4-4z" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round"/>
                <path d="M10 2v4h4" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round"/>
                <path d="M7 10h4M7 13h4" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            }
            label={d.label}
            sublabel={d.sublabel}
            onClick={() => {}}
          />
        ))}
      </div>

      <p className="px-5 py-4 text-xs text-gray-400 text-center leading-relaxed">
        Lifestyle Money is authorised and regulated by the Financial Conduct Authority.
        FCA Registration No. 123456.
      </p>
    </div>
  );
}

function CloseAccount({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<'confirm' | 'reason' | 'done'>('confirm');
  const reasons = [
    'I no longer need this account',
    'I found a better service',
    'Concerns about fees',
    'Security concerns',
    'Other reason',
  ];
  const [reason, setReason] = useState('');

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)' }}>
        <div className="flex items-center gap-3 px-5 pt-12 pb-4">
          <button onClick={onBack}
            className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8l5 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h1 className="text-xl font-bold text-white">Close Account</h1>
        </div>
      </div>

      {step === 'confirm' && (
        <div className="px-5 py-6">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <path d="M16 4l12 21H4L16 4z" stroke="#EF4444" strokeWidth="2" strokeLinejoin="round"/>
              <path d="M16 13v6" stroke="#EF4444" strokeWidth="2" strokeLinecap="round"/>
              <circle cx="16" cy="22" r="1" fill="#EF4444"/>
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 text-center mb-2">Are you sure?</h2>
          <p className="text-gray-500 text-sm text-center leading-relaxed mb-6">
            Closing your account is permanent. All your balances must be withdrawn first.
            This action cannot be undone.
          </p>
          <div className="space-y-3">
            <button onClick={() => setStep('reason')}
              className="w-full py-3.5 rounded-2xl bg-red-500 text-white font-semibold text-sm">
              Continue to Close Account
            </button>
            <button onClick={onBack}
              className="w-full py-3.5 rounded-2xl border border-gray-200 text-gray-700 font-semibold text-sm">
              Keep My Account
            </button>
          </div>
        </div>
      )}

      {step === 'reason' && (
        <div className="px-5 py-6">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Why are you leaving?</h2>
          <p className="text-sm text-gray-500 mb-4">Your feedback helps us improve.</p>
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden mb-5">
            {reasons.map((r, i) => (
              <button key={r} onClick={() => setReason(r)}
                className={`w-full flex items-center justify-between px-4 py-3.5 ${i > 0 ? 'border-t border-gray-50' : ''} active:bg-gray-50 text-left`}>
                <span className="text-sm text-gray-900">{r}</span>
                {reason === r && (
                  <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                )}
              </button>
            ))}
          </div>
          <button
            onClick={() => reason && setStep('done')}
            disabled={!reason}
            className="w-full py-3.5 rounded-2xl text-white font-semibold text-sm disabled:opacity-40"
            style={{ background: '#EF4444' }}>
            Submit & Close Account
          </button>
        </div>
      )}

      {step === 'done' && (
        <div className="px-5 py-12 text-center">
          <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="12" stroke="#22C55E" strokeWidth="2"/>
              <path d="M10 16l4 4 8-8" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Request Submitted</h2>
          <p className="text-gray-500 text-sm leading-relaxed">
            Your account closure request has been submitted. Our team will contact you within 5 working days.
          </p>
        </div>
      )}
    </div>
  );
}

function AddAccount({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const [step, setStep] = useState<'choose' | 'details' | 'verify' | 'done'>('choose');
  const [accountType, setAccountType] = useState<'personal' | 'business' | null>(null);
  const [form, setForm] = useState({ name: '', email: '', company: '' });
  const [verifyCode, setVerifyCode] = useState('');

  const accountOptions = [
    {
      id: 'personal' as const,
      icon: '👤',
      label: 'Personal Account',
      description: 'For individuals managing personal finances',
    },
    {
      id: 'business' as const,
      icon: '🏢',
      label: 'Business Account',
      description: 'For companies, freelancers and sole traders',
    },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Add New Account" onBack={step === 'choose' ? onBack : () => setStep(step === 'details' ? 'choose' : step === 'verify' ? 'details' : 'verify')} />
      </div>

      {/* Progress bar */}
      {step !== 'done' && (
        <div className="px-5 pt-4 pb-2">
          <div className="flex items-center gap-2 mb-1">
            {(['choose', 'details', 'verify'] as const).map((s, i) => (
              <div key={s} className="flex-1 h-1 rounded-full overflow-hidden bg-gray-100">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ background: '#F5A623', width: ['choose', 'details', 'verify'].indexOf(step) >= i ? '100%' : '0%' }}
                />
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400">
            Step {(['choose', 'details', 'verify'] as const).indexOf(step) + 1} of 3
          </p>
        </div>
      )}

      {step === 'choose' && (
        <div className="px-5 py-4">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Choose account type</h2>
          <p className="text-sm text-gray-500 mb-5">Select the type of account you'd like to add.</p>
          <div className="space-y-3 mb-6">
            {accountOptions.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setAccountType(opt.id)}
                className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all ${
                  accountType === opt.id ? 'border-[#F5A623] bg-[rgba(245,166,35,0.05)]' : 'border-gray-100 bg-white'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center text-2xl flex-shrink-0">
                  {opt.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900">{opt.label}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{opt.description}</p>
                </div>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${accountType === opt.id ? 'border-[#F5A623]' : 'border-gray-200'}`}>
                  {accountType === opt.id && <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#F5A623' }} />}
                </div>
              </button>
            ))}
          </div>
          <button
            onClick={() => accountType && setStep('details')}
            disabled={!accountType}
            className="w-full py-3.5 rounded-2xl text-white font-semibold text-sm disabled:opacity-40"
            style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}
          >
            Continue
          </button>
        </div>
      )}

      {step === 'details' && (
        <div className="px-5 py-4">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Account details</h2>
          <p className="text-sm text-gray-500 mb-5">
            {accountType === 'business' ? 'Enter your business information.' : 'Enter your personal information.'}
          </p>
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden mb-4">
            <div className="px-4 py-3.5">
              <p className="text-xs text-gray-400 mb-1">Full Name</p>
              <input
                className="w-full text-sm font-medium text-gray-900 outline-none bg-transparent"
                placeholder="Enter your full name"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="px-4 py-3.5 border-t border-gray-50">
              <p className="text-xs text-gray-400 mb-1">Email Address</p>
              <input
                className="w-full text-sm font-medium text-gray-900 outline-none bg-transparent"
                placeholder="Enter your email"
                type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              />
            </div>
            {accountType === 'business' && (
              <div className="px-4 py-3.5 border-t border-gray-50">
                <p className="text-xs text-gray-400 mb-1">Company Name</p>
                <input
                  className="w-full text-sm font-medium text-gray-900 outline-none bg-transparent"
                  placeholder="Enter your company name"
                  value={form.company}
                  onChange={e => setForm(f => ({ ...f, company: e.target.value }))}
                />
              </div>
            )}
          </div>
          <button
            onClick={() => {
              const ready = form.name && form.email && (accountType === 'personal' || form.company);
              if (ready) setStep('verify');
            }}
            disabled={!form.name || !form.email || (accountType === 'business' && !form.company)}
            className="w-full py-3.5 rounded-2xl text-white font-semibold text-sm disabled:opacity-40"
            style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}
          >
            Continue
          </button>
        </div>
      )}

      {step === 'verify' && (
        <div className="px-5 py-4">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Verify your identity</h2>
          <p className="text-sm text-gray-500 mb-1">
            We've sent a 6-digit code to <span className="font-medium text-gray-700">{form.email}</span>.
          </p>
          <p className="text-xs text-gray-400 mb-5">Check your inbox and enter the code below.</p>
          <div className="bg-white rounded-2xl border border-gray-100 px-4 py-4 mb-4">
            <input
              className="w-full text-2xl font-bold text-center text-gray-900 outline-none bg-transparent tracking-[0.4em]"
              placeholder="------"
              maxLength={6}
              value={verifyCode}
              onChange={e => setVerifyCode(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <button
            onClick={() => verifyCode.length === 6 && setStep('done')}
            disabled={verifyCode.length !== 6}
            className="w-full py-3.5 rounded-2xl text-white font-semibold text-sm disabled:opacity-40 mb-3"
            style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}
          >
            Verify & Create Account
          </button>
          <button className="w-full py-2 text-sm text-gray-400 font-medium">
            Resend code
          </button>
        </div>
      )}

      {step === 'done' && (
        <div className="px-5 py-12 text-center">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: 'rgba(245,166,35,0.1)' }}>
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="15" stroke="#F5A623" strokeWidth="2"/>
              <path d="M13 20l5 5 9-9" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Account Created!</h2>
          <p className="text-gray-500 text-sm leading-relaxed mb-2">
            Your new {accountType === 'business' ? 'business' : 'personal'} account has been created successfully.
          </p>
          {accountType === 'business' && form.company && (
            <p className="text-xs text-gray-400 mb-6">{form.company}</p>
          )}
          <button
            onClick={onDone}
            className="w-full py-3.5 rounded-2xl text-white font-semibold text-sm"
            style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}
          >
            Go to Accounts
          </button>
        </div>
      )}
    </div>
  );
}

function SwitchAccount({ onBack, current, onSwitch, onAddAccount }: {
  onBack: () => void;
  current: 'personal' | 'business';
  onSwitch: (a: 'personal' | 'business') => void;
  onAddAccount: () => void;
}) {
  const accounts = [
    {
      id: 'personal' as const,
      label: 'Personal Account',
      sublabel: 'jason@lifestyle.money',
      icon: '👤',
      balance: '£4,251.00',
    },
    {
      id: 'business' as const,
      label: 'Business Account',
      sublabel: 'JM Digital Ltd',
      icon: '🏢',
      balance: '£18,340.50',
    },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Switch Account" onBack={onBack} />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Linked Accounts</p>
      <div className="bg-white border-t border-b border-gray-100">
        {accounts.map((acc, i) => (
          <button key={acc.id} onClick={() => onSwitch(acc.id)}
            className={`w-full flex items-center gap-3 px-5 py-4 ${i > 0 ? 'border-t border-gray-50' : ''} active:bg-gray-50 text-left`}>
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-xl flex-shrink-0">
              {acc.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-gray-900">{acc.label}</p>
              <p className="text-xs text-gray-400 mt-0.5">{acc.sublabel}</p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="font-bold text-sm text-gray-900">{acc.balance}</p>
              {current === acc.id ? (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: '#F5A623' }}>Active</span>
              ) : (
                <span className="text-[10px] text-gray-400 font-medium">Tap to switch</span>
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="px-5 py-4">
        <button
          onClick={onAddAccount}
          className="w-full py-3 rounded-2xl border-2 border-dashed border-gray-200 text-gray-500 text-sm font-medium flex items-center justify-center gap-2 active:bg-gray-50 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          Add Another Account
        </button>
      </div>
    </div>
  );
}

// ─── Statements Section ──────────────────────────────────────────────────────

interface StatementMonth { year: number; month: number; label: string; transactionCount: number; totalIn: number; totalOut: number; currency: string; }

function StatementsSection({ onBack }: { onBack: () => void }) {
  const [years, setYears] = useState<{ year: number; months: StatementMonth[] }[]>([]);
  const [openYear, setOpenYear] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/wallet/statements')
      .then((r) => r.json())
      .then((d) => {
        setYears(d.years ?? []);
        if (d.years?.length) setOpenYear(d.years[0].year);
      })
      .finally(() => setLoading(false));
  }, []);

  function downloadCSV(year: number, month: number) {
    const a = document.createElement('a');
    a.href = `/api/wallet/statements/download?year=${year}&month=${month}&format=csv`;
    a.download = `statement-${year}-${String(month).padStart(2, '0')}.csv`;
    a.click();
  }

  function openPDF(year: number, month: number) {
    window.open(`/statements/print?year=${year}&month=${month}`, '_blank');
  }

  function fmtAmt(n: number, currency: string) {
    const sym = currency === 'EUR' ? '€' : '£';
    return `${sym}${(n / 100).toFixed(2)}`;
  }

  return (
    <div className="app-shell min-h-screen pb-10" style={{ background: '#FFFBF0' }}>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Statements" onBack={onBack} />
      </div>
      <div className="px-5 space-y-3 pt-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
          </div>
        ) : years.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
            <p className="text-gray-400 text-sm">No statements available yet.</p>
            <p className="text-gray-300 text-xs mt-1">Statements appear once you have completed transactions.</p>
          </div>
        ) : (
          years.map(({ year, months }) => (
            <div key={year} className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              {/* Year header */}
              <button
                onClick={() => setOpenYear(openYear === year ? null : year)}
                className="w-full flex items-center justify-between px-4 py-3.5 text-left">
                <span className="text-sm font-bold text-gray-900">{year}</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"
                  style={{ transform: openYear === year ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                  <path d="M4 6l4 4 4-4" stroke="#9CA3AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>

              {/* Months */}
              {openYear === year && months.map((m) => (
                <div key={`${m.year}-${m.month}`}
                  className="border-t border-gray-50 px-4 py-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{m.label}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {m.transactionCount} transaction{m.transactionCount !== 1 ? 's' : ''}
                        {m.totalIn > 0 && <span className="text-green-600"> · +{fmtAmt(m.totalIn, m.currency)}</span>}
                        {m.totalOut > 0 && <span className="text-gray-500"> · -{fmtAmt(m.totalOut, m.currency)}</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => downloadCSV(m.year, m.month)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border border-gray-200 text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors">
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                        <path d="M6.5 1v7M4 6l2.5 2.5L9 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M2 10h9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                      </svg>
                      CSV
                    </button>
                    <button
                      onClick={() => openPDF(m.year, m.month)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-white transition-colors"
                      style={{ background: '#1a1a2e' }}>
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                        <rect x="2" y="1" width="9" height="11" rx="1.5" stroke="white" strokeWidth="1.4"/>
                        <path d="M4 5h5M4 7.5h5M4 10h3" stroke="white" strokeWidth="1.2" strokeLinecap="round"/>
                      </svg>
                      PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}

        <p className="text-center text-xs text-gray-400 pt-2">
          Statements show completed transactions only. For queries contact support@lifestyle.money
        </p>
      </div>
    </div>
  );
}

function SettingsSection({ onBack, onNavigate }: { onBack: () => void; onNavigate: (s: Section) => void }) {
  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}>
        <BackHeader title="Settings" onBack={onBack} />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Preferences</p>
      <div className="bg-white border-t border-b border-gray-100">
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M15 10.5a6 6 0 11-12 0 6 6 0 0112 0zM9 7.5V10l2 2" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
          label="Privacy & Security"
          sublabel="PIN, biometrics, 2FA"
          onClick={() => onNavigate('privacy')}
        />
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 2l1 3h3l-2.5 2 1 3L9 8.5 6.5 10l1-3L5 5h3l1-3z" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round"/><path d="M4 14h10" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
          label="Notifications"
          sublabel="Manage push notifications"
          onClick={() => onNavigate('notifications')}
        />
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M10 2H5a1 1 0 00-1 1v12a1 1 0 001 1h8a1 1 0 001-1V6l-4-4z" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round"/><path d="M10 2v4h4" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round"/></svg>}
          label="Legal Documents"
          sublabel="T&Cs, Privacy Policy, FCA info"
          onClick={() => onNavigate('legal')}
        />
      </div>

      <p className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Danger Zone</p>
      <div className="bg-white border-t border-b border-gray-100">
        <SettingsRow
          icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 2l2.5 5h5.5l-4.5 3 1.5 5L9 12.5 4.5 15 6 10l-4.5-3H7L9 2z" stroke="#EF4444" strokeWidth="1.5" strokeLinejoin="round"/></svg>}
          label="Close Account"
          sublabel="Permanently close your account"
          onClick={() => onNavigate('closeAccount')}
          danger
        />
      </div>
    </div>
  );
}

// ─── Main Profile Page ─────────────────────────────────────────────────────────

export default function ProfilePage() {
  const router = useRouter();
  const [section, setSection] = useState<Section>('main');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/wallet/me')
      .then((r) => r.json())
      .then((d) => { if (d.user?.id) setWalletId(d.user.id); })
      .catch(() => {});
  }, []);

  function copyWalletId() {
    if (!walletId) return;
    navigator.clipboard.writeText(walletId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const [activeAccount, setActiveAccount] = useState<'personal' | 'business'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('lw_active_account') as 'personal' | 'business') ?? 'personal';
    }
    return 'personal';
  });

  function goBack() {
    if (section === 'main') {
      router.back();
    } else if (['privacy', 'notifications', 'legal', 'closeAccount'].includes(section)) {
      setSection('settings');
    } else {
      setSection('main');
    }
  }

  // Sub-section rendering
  if (section === 'personalDetails') return <PersonalDetails onBack={() => setSection('main')} />;
  if (section === 'taxResidency')   return <TaxResidency onBack={() => setSection('main')} />;
  if (section === 'statements')     return <StatementsSection onBack={() => setSection('main')} />;
  if (section === 'settings')       return <SettingsSection onBack={() => setSection('main')} onNavigate={setSection} />;
  if (section === 'privacy')        return <PrivacySecurity onBack={() => setSection('settings')} />;
  if (section === 'notifications')  return <NotificationsSection onBack={() => setSection('settings')} />;
  if (section === 'legal')          return <LegalDocuments onBack={() => setSection('settings')} />;
  if (section === 'closeAccount')   return <CloseAccount onBack={() => setSection('settings')} />;
  if (section === 'addAccount')     return (
    <AddAccount
      onBack={() => setSection('switchAccount')}
      onDone={() => setSection('switchAccount')}
    />
  );
  if (section === 'switchAccount')  return (
    <SwitchAccount
      onBack={() => setSection('main')}
      current={activeAccount}
      onSwitch={(account) => {
        localStorage.setItem('lw_active_account', account);
        setActiveAccount(account);
        router.push('/dashboard');
      }}
      onAddAccount={() => setSection('addAccount')}
    />
  );

  // ── Main profile screen ──
  return (
    <div className="app-shell min-h-screen pb-10" style={{ background: '#FFFBF0' }}>

      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}
        className="pb-8 pt-12">
        <div className="flex items-center gap-3 px-5 mb-6">
          <button onClick={() => router.back()}
            className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8l5 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h1 className="text-xl font-bold text-white">My Profile</h1>
        </div>

        {/* Avatar + name */}
        <div className="flex flex-col items-center px-5">
          <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-lg mb-3">
            <span className="text-3xl font-bold" style={{ color: '#F5A623' }}>JM</span>
          </div>
          <h2 className="text-xl font-bold text-white">Jason Maskell</h2>
          <p className="text-white/80 text-sm mt-0.5">jason@lifestyle.money</p>

          {/* Active account badge */}
          <button
            onClick={() => setSection('switchAccount')}
            className="mt-3 flex items-center gap-2 bg-white/20 rounded-full px-4 py-1.5 border border-white/30">
            <span className="text-white text-xs font-semibold">
              {activeAccount === 'personal' ? '👤 Personal Account' : '🏢 Business Account'}
            </span>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M3 5l3 3 3-3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-5 pt-5 space-y-3">

        {/* Personal Details card */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <SettingsRow
            icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="6" r="3" stroke="#6B7280" strokeWidth="1.5"/><path d="M3 16c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
            label="Personal Details"
            sublabel="Name, address, contact info"
            onClick={() => setSection('personalDetails')}
          />
          <SettingsRow
            icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="2" y="4" width="14" height="10" rx="1.5" stroke="#6B7280" strokeWidth="1.5"/><path d="M2 7h14" stroke="#6B7280" strokeWidth="1.5"/><path d="M5 12h4" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
            label="Tax Residency"
            sublabel="CRS / FATCA reporting"
            onClick={() => setSection('taxResidency')}
          />
        </div>

        {/* Wallet Owner ID card */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'rgba(245,166,35,0.1)' }}>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <rect x="2" y="4" width="14" height="10" rx="1.5" stroke="#F5A623" strokeWidth="1.5"/>
                    <path d="M2 7h14" stroke="#F5A623" strokeWidth="1.5"/>
                    <circle cx="5.5" cy="11" r="1" fill="#F5A623"/>
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">Wallet Owner ID</p>
                  <p className="text-xs text-gray-400 mt-0.5">Used when registering a business account</p>
                  {walletId ? (
                    <p className="text-xs font-mono text-gray-600 mt-1.5 break-all">{walletId}</p>
                  ) : (
                    <p className="text-xs text-gray-300 mt-1.5">Loading…</p>
                  )}
                </div>
              </div>
              <button
                onClick={copyWalletId}
                disabled={!walletId}
                className="flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40"
                style={{ background: copied ? 'rgba(34,197,94,0.1)' : 'rgba(245,166,35,0.1)', color: copied ? '#16a34a' : '#F5A623' }}
              >
                {copied ? (
                  <>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6l2.5 2.5L10 3" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Copied
                  </>
                ) : (
                  <>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="4" y="4" width="7" height="7" rx="1" stroke="#F5A623" strokeWidth="1.2"/><path d="M3 8H2a1 1 0 01-1-1V2a1 1 0 011-1h5a1 1 0 011 1v1" stroke="#F5A623" strokeWidth="1.2" strokeLinecap="round"/></svg>
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Account switcher card */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <SettingsRow
            icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M3 9l5-5 5 5" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M3 14l5-5 5 5" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            label="Switch Account"
            sublabel={activeAccount === 'personal' ? 'Currently: Personal Account' : 'Currently: Business Account'}
            onClick={() => setSection('switchAccount')}
          />
        </div>

        {/* Statements card */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <SettingsRow
            icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="3" y="2" width="12" height="14" rx="1.5" stroke="#6B7280" strokeWidth="1.5"/><path d="M6 6h6M6 9h6M6 12h4" stroke="#6B7280" strokeWidth="1.3" strokeLinecap="round"/></svg>}
            label="Statements"
            sublabel="Download monthly CSV or PDF statements"
            onClick={() => setSection('statements')}
          />
        </div>

        {/* Settings card */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <SettingsRow
            icon={<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="2" stroke="#6B7280" strokeWidth="1.5"/><path d="M9 2v2M9 14v2M2 9h2M14 9h2M4.2 4.2l1.4 1.4M12.4 12.4l1.4 1.4M4.2 13.8l1.4-1.4M12.4 5.6l1.4-1.4" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round"/></svg>}
            label="Settings"
            sublabel="Privacy, notifications, legal"
            onClick={() => setSection('settings')}
          />
        </div>

        {/* Sign out */}
        <button
          onClick={() => router.push('/')}
          className="w-full py-4 rounded-2xl border border-gray-200 flex items-center justify-center gap-2 text-gray-600 font-semibold text-sm active:bg-gray-50 bg-white">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M7 3H4a1 1 0 00-1 1v10a1 1 0 001 1h3" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round"/>
            <path d="M12 12l3-3-3-3M15 9H7" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span className="text-red-500">Sign Out</span>
        </button>

        {/* Version */}
        <p className="text-center text-xs text-gray-400 pt-2">Lifestyle Wallet v1.0.0</p>
      </div>
    </div>
  );
}
