'use client';

import { useState, useEffect } from 'react';
import { Building2, Mail, Phone, MapPin, RefreshCw, CheckCircle2, Clock, Edit2, Copy, CheckCheck, FileText, Download, ChevronDown, ChevronRight } from 'lucide-react';

interface StatementMonth {
  year: number;
  month: number;
  label: string;
  transactionCount: number;
  totalOut: number;
  currency: string;
}

interface StatementYear {
  year: number;
  months: StatementMonth[];
}

function StatementsPanel() {
  const [years, setYears] = useState<StatementYear[]>([]);
  const [openYear, setOpenYear] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/business/statements')
      .then((r) => r.json())
      .then((d) => {
        setYears(d.years ?? []);
        if (d.years?.length) setOpenYear(d.years[0].year);
      })
      .finally(() => setLoading(false));
  }, []);

  function fmtAmt(n: number) { return `£${(n / 100).toFixed(2)}`; }

  async function downloadCSV(year: number, month: number, label: string) {
    const key = `${year}-${month}-csv`;
    setDownloading(key);
    try {
      const res = await fetch(`/api/business/statements/download?year=${year}&month=${month}&format=csv`);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lifestyle-money-business-statement-${year}-${String(month).padStart(2, '0')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  }

  function openPDF(year: number, month: number) {
    window.open(`/business/statements/print?year=${year}&month=${month}`, '_blank');
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-slate-400 text-sm">
        <RefreshCw size={14} className="animate-spin" /> Loading statements…
      </div>
    );
  }

  if (!years.length) {
    return <p className="text-sm text-slate-400 py-4">No statements available yet.</p>;
  }

  return (
    <div className="space-y-3">
      {years.map((yr) => (
        <div key={yr.year} className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
            onClick={() => setOpenYear(openYear === yr.year ? null : yr.year)}
          >
            <span className="text-sm font-semibold text-slate-800">{yr.year}</span>
            {openYear === yr.year
              ? <ChevronDown size={16} className="text-slate-500" />
              : <ChevronRight size={16} className="text-slate-500" />}
          </button>

          {openYear === yr.year && (
            <div className="divide-y divide-slate-100">
              {yr.months.map((m) => {
                const csvKey = `${m.year}-${m.month}-csv`;
                return (
                  <div key={`${m.year}-${m.month}`} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800">{m.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.transactionCount} payment{m.transactionCount !== 1 ? 's' : ''} · {fmtAmt(m.totalOut)} out
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => downloadCSV(m.year, m.month, m.label)}
                        disabled={downloading === csvKey}
                        className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                      >
                        {downloading === csvKey
                          ? <RefreshCw size={12} className="animate-spin" />
                          : <Download size={12} />}
                        CSV
                      </button>
                      <button
                        onClick={() => openPDF(m.year, m.month)}
                        className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-900 transition-colors"
                      >
                        <FileText size={12} />
                        PDF
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface BusinessProfile {
  id: string;
  businessName: string;
  businessType: string;
  registrationNumber?: string;
  vatNumber?: string;
  email: string;
  phone: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    postcode: string;
    country: string;
  };
  status: string;
  kycStatus: string;
  walletUserId: string;
  createdAt: string;
}

const BUSINESS_TYPE_LABELS: Record<string, string> = {
  sole_trader: 'Sole Trader',
  limited_company: 'Limited Company',
  partnership: 'Partnership',
  charity: 'Charity / Non-profit',
};

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  pending_verification: { label: 'Pending Verification', color: 'text-amber-600 bg-amber-50 border-amber-200' },
  active: { label: 'Active', color: 'text-green-700 bg-green-50 border-green-200' },
  suspended: { label: 'Suspended', color: 'text-red-700 bg-red-50 border-red-200' },
  closed: { label: 'Closed', color: 'text-slate-600 bg-slate-100 border-slate-200' },
};

const KYC_CFG: Record<string, { label: string; icon: React.ReactNode }> = {
  not_started: { label: 'Not Started', icon: <Clock size={14} className="text-slate-400" /> },
  in_progress: { label: 'In Progress', icon: <RefreshCw size={14} className="text-amber-500 animate-spin" /> },
  verified: { label: 'Verified', icon: <CheckCircle2 size={14} className="text-green-500" /> },
  failed: { label: 'Failed', icon: <Clock size={14} className="text-red-500" /> },
};

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs text-slate-500 mb-0.5">{label}</p>
        <p className="text-sm font-mono text-slate-900">{value}</p>
      </div>
      <button
        onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 ml-3 flex-shrink-0"
      >
        {copied ? <CheckCheck size={14} className="text-green-500" /> : <Copy size={14} />}
      </button>
    </div>
  );
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showStatements, setShowStatements] = useState(false);

  useEffect(() => {
    fetch('/api/business/auth/me')
      .then((r) => r.json())
      .then((d) => setProfile(d.business || null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <RefreshCw size={24} className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (!profile) return null;

  const statusCfg = STATUS_CFG[profile.status] || { label: profile.status, color: 'text-slate-600 bg-slate-100 border-slate-200' };
  const kycCfg = KYC_CFG[profile.kycStatus] || { label: profile.kycStatus, icon: null };

  const addressLines = [
    profile.address.line1,
    profile.address.line2,
    profile.address.city,
    profile.address.postcode,
    profile.address.country,
  ].filter(Boolean).join(', ');

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Account Profile</h1>
          <p className="text-slate-500 text-sm mt-0.5">Your business account details</p>
        </div>
        <span className={`text-xs font-medium px-3 py-1.5 rounded-full border ${statusCfg.color}`}>
          {statusCfg.label}
        </span>
      </div>

      {/* Business identity */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-slate-800 to-slate-900 p-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-amber-500 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-2xl font-bold text-slate-900">
                {profile.businessName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">{profile.businessName}</h2>
              <p className="text-slate-400 text-sm">{BUSINESS_TYPE_LABELS[profile.businessType] || profile.businessType}</p>
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex items-start gap-3">
            <Mail size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
            <Field label="Email Address" value={profile.email} />
          </div>
          <div className="flex items-start gap-3">
            <Phone size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
            <Field label="Phone Number" value={profile.phone} />
          </div>
          <div className="flex items-start gap-3 sm:col-span-2">
            <MapPin size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
            <Field label="Business Address" value={addressLines} />
          </div>
          {profile.registrationNumber && (
            <div className="flex items-start gap-3">
              <Building2 size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
              <Field label="Companies House Number" value={profile.registrationNumber} />
            </div>
          )}
          {profile.vatNumber && (
            <div className="flex items-start gap-3">
              <Building2 size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
              <Field label="VAT Number" value={profile.vatNumber} />
            </div>
          )}
        </div>
      </div>

      {/* Account & KYC status */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <p className="text-sm font-semibold text-slate-700">Verification & Compliance</p>

        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">Account Status</p>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full border ${statusCfg.color}`}>
              {statusCfg.label}
            </span>
          </div>
          <div className="p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">KYB / KYC Status</p>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              {kycCfg.icon}
              {kycCfg.label}
            </span>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-4">
          <CopyField label="Wallet Owner ID (linked account)" value={profile.walletUserId} />
          <CopyField label="Business Account ID" value={profile.id} />
        </div>

        <div className="text-xs text-slate-400 pt-1">
          Account created {new Date(profile.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
      </div>

      {/* Statements */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <button
          className="w-full flex items-center gap-4 p-5 hover:bg-slate-50 transition-colors text-left"
          onClick={() => setShowStatements((s) => !s)}
        >
          <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center flex-shrink-0">
            <FileText size={18} className="text-amber-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-800">Statements</p>
            <p className="text-xs text-slate-500 mt-0.5">Download monthly CSV or PDF statements</p>
          </div>
          {showStatements
            ? <ChevronDown size={16} className="text-slate-400 flex-shrink-0" />
            : <ChevronRight size={16} className="text-slate-400 flex-shrink-0" />}
        </button>
        {showStatements && (
          <div className="px-5 pb-5 border-t border-slate-100">
            <div className="pt-4">
              <StatementsPanel />
            </div>
          </div>
        )}
      </div>

      {/* Edit notice */}
      <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <Edit2 size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-800">
          To update your business details, contact our support team. Changes to business name or address require document verification.
        </p>
      </div>
    </div>
  );
}
