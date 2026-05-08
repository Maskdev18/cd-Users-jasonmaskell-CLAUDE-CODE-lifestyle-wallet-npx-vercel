'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Shield, Users, ListChecks, ChevronRight, ToggleLeft, ToggleRight,
  User, Briefcase, Building, ShieldCheck, AlertTriangle, ClipboardList,
} from 'lucide-react';

interface AgeVerification {
  enabled: boolean;
  minimumAge: number;
}

interface AgeGateAttempt {
  id: string;
  walletUserId: string;
  terminalId: string | null;
  minimumAge: number;
  outcome: 'passed' | 'failed_not_verified' | 'failed_too_young' | 'failed_dob_missing';
  customerAge: number | null;
  attemptedAt: string;
}

interface ComplianceSettings {
  signatories: Array<{ walletUserId: string; name: string; addedAt: string }>;
  minApprovalsRequired: number;
  whitelistEnabled: boolean;
  ageVerification: AgeVerification;
  complianceTier: 'sole_trader' | 'sme' | 'corporate';
  companyNumber?: string;
  taxCode?: string;
}

const TIER_META = {
  sole_trader: { label: 'Sole Trader', icon: User,     color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  sme:         { label: 'SME',         icon: Briefcase, color: 'text-blue-600',    bg: 'bg-blue-50',    border: 'border-blue-200' },
  corporate:   { label: 'Corporate',   icon: Building,  color: 'text-purple-600',  bg: 'bg-purple-50',  border: 'border-purple-200' },
};

const OUTCOME_LABELS: Record<AgeGateAttempt['outcome'], { label: string; colour: string }> = {
  passed:               { label: 'Passed',           colour: 'text-green-700 bg-green-50 border-green-200' },
  failed_not_verified:  { label: 'Not verified',     colour: 'text-amber-700 bg-amber-50 border-amber-200' },
  failed_too_young:     { label: 'Too young',        colour: 'text-red-700 bg-red-50 border-red-200' },
  failed_dob_missing:   { label: 'DOB missing',      colour: 'text-red-700 bg-red-50 border-red-200' },
};

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function CompliancePage() {
  const [settings, setSettings]     = useState<ComplianceSettings | null>(null);
  const [ageLog, setAgeLog]         = useState<AgeGateAttempt[]>([]);
  const [saving, setSaving]         = useState(false);
  const [message, setMessage]       = useState('');
  const [showLog, setShowLog]       = useState(false);

  useEffect(() => {
    fetch('/api/business/compliance/settings')
      .then((r) => r.json())
      .then((d) => setSettings(d))
      .catch(() => setMessage('Failed to load compliance settings'));
  }, []);

  async function toggleWhitelist() {
    if (!settings) return;
    setSaving(true); setMessage('');
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ whitelistEnabled: !settings.whitelistEnabled }),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings((s) => s ? { ...s, whitelistEnabled: data.whitelistEnabled } : s);
      setMessage(`Payment whitelist ${data.whitelistEnabled ? 'enabled' : 'disabled'}`);
    } else { setMessage(data.error || 'Failed to update'); }
    setSaving(false);
  }

  async function updateMinApprovals(min: number) {
    if (!settings) return;
    setSaving(true); setMessage('');
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minApprovalsRequired: min }),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings((s) => s ? { ...s, minApprovalsRequired: data.minApprovalsRequired } : s);
      setMessage('Approval threshold updated');
    } else { setMessage(data.error || 'Failed to update'); }
    setSaving(false);
  }

  async function updateAgeVerification(patch: Partial<AgeVerification>) {
    if (!settings) return;
    setSaving(true); setMessage('');
    const next = { ...settings.ageVerification, ...patch };
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ageVerification: next }),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings((s) => s ? { ...s, ageVerification: data.ageVerification } : s);
      setMessage(`Age verification ${next.enabled ? 'enabled' : 'disabled'}`);
    } else { setMessage(data.error || 'Failed to update'); }
    setSaving(false);
  }

  async function loadAgeLog() {
    if (showLog) { setShowLog(false); return; }
    const res = await fetch('/api/business/compliance/age-gate-log');
    if (res.ok) {
      const d = await res.json();
      setAgeLog(d.attempts || []);
    }
    setShowLog(true);
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const tier = settings.complianceTier;
  const tierMeta = TIER_META[tier];
  const TierIcon = tierMeta.icon;
  const isSoleTrader = tier === 'sole_trader';
  const totalSignatories = 1 + settings.signatories.length;
  const av = settings.ageVerification;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-blue-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Compliance & Governance</h1>
          <p className="text-gray-500 text-sm">Payment controls and access restrictions for your business</p>
        </div>
      </div>

      {/* Tier badge */}
      <div className={`flex items-center gap-3 rounded-xl border px-5 py-4 ${tierMeta.bg} ${tierMeta.border}`}>
        <TierIcon className={`h-6 w-6 flex-shrink-0 ${tierMeta.color}`} />
        <div className="flex-1">
          <p className={`font-semibold text-sm ${tierMeta.color}`}>{tierMeta.label} Account</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {isSoleTrader
              ? 'Simplified compliance — whitelist and age verification available'
              : 'Full compliance suite — dual approval, whitelist and age verification available'}
          </p>
        </div>
        {(settings.companyNumber || settings.taxCode) && (
          <div className="text-right text-xs text-gray-500 space-y-0.5">
            {settings.companyNumber && <p>Co. No: {settings.companyNumber}</p>}
            {settings.taxCode && <p>Tax: {settings.taxCode}</p>}
          </div>
        )}
      </div>

      {message && (
        <div className="bg-blue-50 text-blue-800 border border-blue-200 rounded-lg px-4 py-3 text-sm">
          {message}
        </div>
      )}

      {/* Age Verification — all tiers */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-gray-900">Age Verification Gate</h2>
        </div>
        <p className="text-gray-500 text-sm">
          When enabled, customers must have completed Lifestyle Money identity verification (KYC) and meet the minimum age to use their wallet at your terminals or events. The check is automatic — customers see only a pass or fail.
        </p>

        {/* Toggle */}
        <div className="flex items-center justify-between p-3 rounded-lg border border-gray-100">
          <div>
            <p className="text-sm font-medium text-gray-800">Age gate enforcement</p>
            <p className="text-xs text-gray-500">
              {av.enabled
                ? `Active — minimum age ${av.minimumAge} required`
                : 'Inactive — no age restriction applied'}
            </p>
          </div>
          <button
            onClick={() => updateAgeVerification({ enabled: !av.enabled })}
            disabled={saving}
            className="flex items-center gap-2 text-sm font-medium transition-colors"
          >
            {av.enabled
              ? <ToggleRight className="h-8 w-8 text-indigo-600" />
              : <ToggleLeft className="h-8 w-8 text-gray-400" />}
          </button>
        </div>

        {/* Minimum age selector */}
        {av.enabled && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">Minimum age required</p>
            <div className="flex gap-2 flex-wrap">
              {[18, 19, 20, 21, 22, 23, 24, 25].map((age) => (
                <button
                  key={age}
                  onClick={() => updateAgeVerification({ minimumAge: age })}
                  disabled={saving}
                  className={`w-12 h-10 rounded-lg border text-sm font-semibold transition-colors ${
                    av.minimumAge === age
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-indigo-400'
                  }`}
                >
                  {age}
                </button>
              ))}
            </div>
            <p className="text-xs text-indigo-700 bg-indigo-50 rounded px-3 py-2">
              Age is calculated from each customer's KYC-verified date of birth — not just their verified status. You can set a higher age than 18 for specific venues or events.
            </p>
          </div>
        )}

        {/* Per-terminal note */}
        {av.enabled && (
          <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded px-3 py-2">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-amber-500" />
            <span>
              Individual POS terminals can override this age limit. Go to{' '}
              <Link href="/business/pos/api-keys" className="text-indigo-600 underline">POS Terminals</Link>{' '}
              to set per-terminal minimum ages for different venues or events.
            </span>
          </div>
        )}

        {/* Age gate log */}
        <div>
          <button
            onClick={loadAgeLog}
            className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
          >
            <ClipboardList className="h-4 w-4" />
            {showLog ? 'Hide' : 'View'} age gate log
          </button>

          {showLog && (
            <div className="mt-4 space-y-2">
              {ageLog.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No age gate checks recorded yet.</p>
              ) : (
                ageLog.slice(0, 50).map((a) => {
                  const meta = OUTCOME_LABELS[a.outcome];
                  return (
                    <div key={a.id} className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 text-sm">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${meta.colour}`}>
                        {meta.label}
                      </span>
                      <span className="font-mono text-gray-500 text-xs truncate flex-1">{a.walletUserId}</span>
                      {a.customerAge !== null && (
                        <span className="text-xs text-gray-400">Age {a.customerAge}</span>
                      )}
                      <span className="text-xs text-gray-400 whitespace-nowrap">{fmtTime(a.attemptedAt)}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dual Approval — SME/Corporate only */}
      {!isSoleTrader && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-purple-600" />
            <h2 className="text-lg font-semibold text-gray-900">Dual Approval / 4-Eyes Principle</h2>
          </div>
          <p className="text-gray-500 text-sm">
            Require multiple authorised signatories to approve each payment batch before funds are released.
          </p>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Minimum approvals required ({totalSignatories} signator{totalSignatories === 1 ? 'y' : 'ies'} total)
            </label>
            <div className="flex gap-2">
              {Array.from({ length: totalSignatories }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => updateMinApprovals(n)}
                  disabled={saving}
                  className={`w-10 h-10 rounded-lg border text-sm font-semibold transition-colors ${
                    settings.minApprovalsRequired === n
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-purple-400'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            {settings.minApprovalsRequired > 1 && (
              <p className="text-xs text-purple-700 bg-purple-50 rounded px-3 py-2">
                4-eyes active — {settings.minApprovalsRequired} approvals required before payments execute.
              </p>
            )}
          </div>

          <Link
            href="/business/compliance/signatories"
            className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-gray-800">Manage Signatories</p>
              <p className="text-xs text-gray-500">{settings.signatories.length} additional signator{settings.signatories.length === 1 ? 'y' : 'ies'} configured</p>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-400" />
          </Link>
        </div>
      )}

      {/* Payment Whitelist — all tiers */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <ListChecks className="h-5 w-5 text-green-600" />
          <h2 className="text-lg font-semibold text-gray-900">Payment Whitelist</h2>
        </div>
        <p className="text-gray-500 text-sm">
          When enabled, bulk payment uploads are rejected if any recipient is not on your pre-approved whitelist.
        </p>

        <div className="flex items-center justify-between p-3 rounded-lg border border-gray-100">
          <div>
            <p className="text-sm font-medium text-gray-800">Whitelist enforcement</p>
            <p className="text-xs text-gray-500">
              {settings.whitelistEnabled ? 'Active — only whitelisted payees allowed' : 'Inactive — all payees permitted'}
            </p>
          </div>
          <button
            onClick={toggleWhitelist}
            disabled={saving}
            className="flex items-center gap-2 text-sm font-medium transition-colors"
          >
            {settings.whitelistEnabled
              ? <ToggleRight className="h-8 w-8 text-green-600" />
              : <ToggleLeft className="h-8 w-8 text-gray-400" />}
          </button>
        </div>

        <Link
          href="/business/compliance/whitelist"
          className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors"
        >
          <div>
            <p className="text-sm font-medium text-gray-800">Manage Whitelist</p>
            <p className="text-xs text-gray-500">Add, view and remove approved payees</p>
          </div>
          <ChevronRight className="h-4 w-4 text-gray-400" />
        </Link>
      </div>

      {/* Self-dealing — SME/Corporate only */}
      {!isSoleTrader && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
          <div className="flex items-center gap-3">
            <Shield className="h-5 w-5 text-red-500" />
            <h2 className="text-lg font-semibold text-gray-900">Self-Dealing Protection</h2>
          </div>
          <p className="text-gray-500 text-sm">
            Automatically active — approvers cannot approve payments to their own wallet. Any such payment in a batch will be blocked and marked as failed.
          </p>
          <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 rounded px-3 py-2">
            <Shield className="h-3.5 w-3.5 flex-shrink-0" />
            Always enforced for SME & Corporate accounts — no configuration needed
          </div>
        </div>
      )}

      {/* Sole trader note */}
      {isSoleTrader && (
        <div className="bg-gray-50 rounded-xl border border-gray-200 p-5 text-sm text-gray-500">
          <p className="font-medium text-gray-700 mb-1">Self-dealing protection not applicable</p>
          <p>As a sole trader you are the business — self-dealing rules apply to organisations with employees. Upgrade to SME or Corporate to unlock dual approval and self-dealing controls.</p>
        </div>
      )}
    </div>
  );
}
