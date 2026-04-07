'use client';

import { useState, useEffect } from 'react';
import { Bell, Shield, RefreshCw, Check, ChevronRight, ExternalLink } from 'lucide-react';

interface BusinessInfo {
  businessName: string;
  email: string;
  status: string;
  walletUserId: string;
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b border-slate-100 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800">{label}</p>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 ${
        enabled ? 'bg-amber-500' : 'bg-slate-200'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
          enabled ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const [business, setBusiness] = useState<BusinessInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  // Notification preferences (local state — would persist to account in production)
  const [notifyApproval, setNotifyApproval] = useState(true);
  const [notifyCompletion, setNotifyCompletion] = useState(true);
  const [notifyFailure, setNotifyFailure] = useState(true);
  const [emailReceipts, setEmailReceipts] = useState(false);

  // Password change
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);

  useEffect(() => {
    fetch('/api/business/auth/me')
      .then((r) => r.json())
      .then((d) => setBusiness(d.business || null))
      .finally(() => setLoading(false));
  }, []);

  const handleSaveNotifications = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess(false);
    if (pwForm.next !== pwForm.confirm) { setPwError('New passwords do not match'); return; }
    if (pwForm.next.length < 8) { setPwError('Password must be at least 8 characters'); return; }
    setPwLoading(true);
    try {
      const res = await fetch('/api/business/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pwForm.current, newPassword: pwForm.next }),
      });
      const d = await res.json();
      if (!res.ok) { setPwError(d.error || 'Failed to change password'); return; }
      setPwSuccess(true);
      setPwForm({ current: '', next: '', confirm: '' });
    } catch {
      setPwError('Something went wrong');
    } finally {
      setPwLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <RefreshCw size={24} className="animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-500 text-sm mt-0.5">Manage your notification and security preferences</p>
      </div>

      {/* Notifications */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100">
          <Bell size={16} className="text-amber-500" />
          <p className="text-sm font-semibold text-slate-800">Notifications</p>
        </div>
        <div className="px-6">
          <SettingRow
            label="Payment approval requests"
            description="Notify when a payment batch needs wallet owner approval"
          >
            <Toggle enabled={notifyApproval} onChange={setNotifyApproval} />
          </SettingRow>
          <SettingRow
            label="Payment completion"
            description="Notify when approved payments have been processed"
          >
            <Toggle enabled={notifyCompletion} onChange={setNotifyCompletion} />
          </SettingRow>
          <SettingRow
            label="Payment failures"
            description="Notify when one or more payments in a batch fail"
          >
            <Toggle enabled={notifyFailure} onChange={setNotifyFailure} />
          </SettingRow>
          <SettingRow
            label="Email payment receipts"
            description={`Send PDF receipt to ${business?.email} after each completed batch`}
          >
            <Toggle enabled={emailReceipts} onChange={setEmailReceipts} />
          </SettingRow>
        </div>
        <div className="px-6 py-4 border-t border-slate-100 flex justify-end">
          <button
            onClick={handleSaveNotifications}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
          >
            {saved ? <><Check size={14} /> Saved</> : 'Save preferences'}
          </button>
        </div>
      </div>

      {/* Security */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100">
          <Shield size={16} className="text-amber-500" />
          <p className="text-sm font-semibold text-slate-800">Security</p>
        </div>

        <form onSubmit={handleChangePassword} className="px-6 py-5 space-y-4">
          <p className="text-sm font-medium text-slate-700">Change Password</p>

          {pwError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {pwError}
            </div>
          )}
          {pwSuccess && (
            <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 flex items-center gap-2">
              <Check size={14} /> Password updated successfully
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Current Password</label>
              <input
                type="password"
                value={pwForm.current}
                onChange={(e) => setPwForm((f) => ({ ...f, current: e.target.value }))}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="Enter current password"
                required
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">New Password</label>
              <input
                type="password"
                value={pwForm.next}
                onChange={(e) => setPwForm((f) => ({ ...f, next: e.target.value }))}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="At least 8 characters"
                required
                minLength={8}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Confirm New Password</label>
              <input
                type="password"
                value={pwForm.confirm}
                onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="Repeat new password"
                required
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={pwLoading}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              {pwLoading ? <RefreshCw size={14} className="animate-spin" /> : null}
              Update Password
            </button>
          </div>
        </form>

        <div className="px-6 py-4 border-t border-slate-100">
          <SettingRow
            label="Two-factor authentication"
            description="Require a code from your authenticator app at login"
          >
            <span className="text-xs text-slate-400 flex items-center gap-1">
              Coming soon <ChevronRight size={12} />
            </span>
          </SettingRow>
        </div>
      </div>

      {/* Linked wallet */}
      {business && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <p className="text-sm font-semibold text-slate-800 mb-3">Linked Wallet Account</p>
          <p className="text-xs text-slate-500 mb-3">
            Payment approvals are sent to the lifestyle.money wallet linked to this business account.
            The wallet owner must approve all outgoing payments.
          </p>
          <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Wallet User ID</p>
              <p className="text-sm font-mono text-slate-800">{business.walletUserId}</p>
            </div>
            <a
              href="/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-amber-600 hover:text-amber-700 font-medium"
            >
              Open Wallet <ExternalLink size={11} />
            </a>
          </div>
          <p className="text-xs text-slate-400 mt-3">
            To change the linked wallet, contact support. This requires identity verification for security reasons.
          </p>
        </div>
      )}
    </div>
  );
}
