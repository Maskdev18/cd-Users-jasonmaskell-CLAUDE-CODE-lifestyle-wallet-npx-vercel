'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shield, Users, ListChecks, ChevronRight, ToggleLeft, ToggleRight, User, Briefcase, Building } from 'lucide-react';

interface ComplianceSettings {
  signatories: Array<{ walletUserId: string; name: string; addedAt: string }>;
  minApprovalsRequired: number;
  whitelistEnabled: boolean;
  complianceTier: 'sole_trader' | 'sme' | 'corporate';
  companyNumber?: string;
  taxCode?: string;
}

const TIER_META = {
  sole_trader: { label: 'Sole Trader', icon: User, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  sme: { label: 'SME', icon: Briefcase, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' },
  corporate: { label: 'Corporate', icon: Building, color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200' },
};

export default function CompliancePage() {
  const [settings, setSettings] = useState<ComplianceSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/business/compliance/settings')
      .then((r) => r.json())
      .then((d) => setSettings(d))
      .catch(() => setMessage('Failed to load compliance settings'));
  }, []);

  async function toggleWhitelist() {
    if (!settings) return;
    setSaving(true);
    setMessage('');
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ whitelistEnabled: !settings.whitelistEnabled }),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings((s) => s ? { ...s, whitelistEnabled: data.whitelistEnabled } : s);
      setMessage(`Payment whitelist ${data.whitelistEnabled ? 'enabled' : 'disabled'}`);
    } else {
      setMessage(data.error || 'Failed to update');
    }
    setSaving(false);
  }

  async function updateMinApprovals(min: number) {
    if (!settings) return;
    setSaving(true);
    setMessage('');
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minApprovalsRequired: min }),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings((s) => s ? { ...s, minApprovalsRequired: data.minApprovalsRequired } : s);
      setMessage('Approval threshold updated');
    } else {
      setMessage(data.error || 'Failed to update');
    }
    setSaving(false);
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-blue-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Compliance & Governance</h1>
          <p className="text-gray-500 text-sm">Payment controls for your business</p>
        </div>
      </div>

      {/* Tier badge */}
      <div className={`flex items-center gap-3 rounded-xl border px-5 py-4 ${tierMeta.bg} ${tierMeta.border}`}>
        <TierIcon className={`h-6 w-6 flex-shrink-0 ${tierMeta.color}`} />
        <div className="flex-1">
          <p className={`font-semibold text-sm ${tierMeta.color}`}>{tierMeta.label} Account</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {isSoleTrader
              ? 'Simplified compliance — whitelist available, self-dealing protection not applicable'
              : 'Full compliance suite — self-dealing protection, dual approval and whitelist available'}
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
            {settings.whitelistEnabled ? (
              <ToggleRight className="h-8 w-8 text-green-600" />
            ) : (
              <ToggleLeft className="h-8 w-8 text-gray-400" />
            )}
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
