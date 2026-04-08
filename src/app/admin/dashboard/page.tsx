'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  Clock,
  GitBranch,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Users,
  Activity,
  Landmark,
} from 'lucide-react';

interface Stats {
  businessAccounts: number;
  pendingApprovals: number;
  completedBatches: number;
  totalBatchVolume: number;
  affiliateCount: number;
  pendingCommissions: number;
  adminUsers: number;
  totalGbpHeld: number;
  totalEurHeld: number;
  balanceFetchError: boolean;
  recentActivity: {
    action: string;
    adminEmail: string;
    detail?: string;
    ts: string;
  }[];
}

function StatCard({
  label,
  value,
  icon,
  sub,
  alert,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  sub?: string;
  alert?: boolean;
}) {
  return (
    <div className={`bg-slate-900 border rounded-xl p-5 ${alert ? 'border-amber-500/40' : 'border-slate-800'}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-xs font-medium uppercase tracking-wide">{label}</p>
          <p className={`text-2xl font-bold mt-1 ${alert ? 'text-amber-400' : 'text-white'}`}>
            {value}
          </p>
          {sub && <p className="text-slate-500 text-xs mt-1">{sub}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${alert ? 'bg-amber-500/10 text-amber-400' : 'bg-slate-800 text-slate-400'}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const ACTION_COLOUR: Record<string, string> = {
  LOGIN:  'text-emerald-400',
  LOGOUT: 'text-slate-400',
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/stats')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setStats)
      .catch(() => setError('Could not load stats'));
  }, []);

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-white text-2xl font-bold">Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">
          Platform overview — {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-red-950/50 border border-red-800 rounded-lg text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={15} />
          {error}
        </div>
      )}

      {/* Stats grid */}
      {stats ? (
        <>
          {/* Total Funds Under Management — full-width hero card */}
          <div className={`rounded-xl border p-5 mb-6 ${stats.balanceFetchError ? 'bg-slate-900 border-slate-700' : 'bg-slate-900 border-amber-500/30'}`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-1">
                  Total Funds Under Management
                </p>
                {stats.balanceFetchError ? (
                  <p className="text-slate-500 text-sm">Could not fetch live balances — check IF API credentials</p>
                ) : (
                  <div className="flex items-baseline gap-6 mt-1">
                    <div>
                      <span className="text-3xl font-bold text-white">
                        £{(stats.totalGbpHeld / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-slate-400 text-sm ml-2">GBP</span>
                    </div>
                    <div>
                      <span className="text-2xl font-bold text-slate-300">
                        €{(stats.totalEurHeld / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-slate-400 text-sm ml-2">EUR</span>
                    </div>
                  </div>
                )}
                <p className="text-slate-500 text-xs mt-2">
                  Live balances across all business accounts · Wallet user balances coming soon
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400 shrink-0">
                <Landmark size={24} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Business Accounts"
              value={stats.businessAccounts}
              icon={<Building2 size={20} />}
              sub="Active business clients"
            />
            <StatCard
              label="Pending Approvals"
              value={stats.pendingApprovals}
              icon={<Clock size={20} />}
              alert={stats.pendingApprovals > 0}
              sub={stats.pendingApprovals > 0 ? 'Awaiting action' : 'All clear'}
            />
            <StatCard
              label="Affiliates"
              value={stats.affiliateCount}
              icon={<GitBranch size={20} />}
              sub="Refer & earn partners"
            />
            <StatCard
              label="Completed Batches"
              value={stats.completedBatches}
              icon={<CheckCircle2 size={20} />}
              sub={`£${stats.totalBatchVolume.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} total`}
            />
          </div>

          {/* Secondary row */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            <StatCard
              label="Batch Volume"
              value={`£${(stats.totalBatchVolume / 1000).toFixed(1)}k`}
              icon={<TrendingUp size={20} />}
              sub="From completed batches"
            />
            <StatCard
              label="Active Admins"
              value={stats.adminUsers}
              icon={<Users size={20} />}
              sub="Staff accounts"
            />
            <StatCard
              label="Pending Commissions"
              value={stats.pendingCommissions}
              icon={<Activity size={20} />}
              alert={stats.pendingCommissions > 0}
              sub={stats.pendingCommissions > 0 ? 'Requires processing' : 'None pending'}
            />
          </div>

          {/* Module Quick Access */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Activity */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                <Activity size={16} className="text-slate-400" />
                Recent Admin Activity
              </h2>
              {stats.recentActivity.length === 0 ? (
                <p className="text-slate-500 text-sm">No activity yet.</p>
              ) : (
                <ul className="space-y-3">
                  {stats.recentActivity.map((entry, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span
                        className={`font-mono font-semibold text-xs ${ACTION_COLOUR[entry.action] ?? 'text-slate-300'}`}
                      >
                        {entry.action}
                      </span>
                      <span className="text-slate-400 flex-1 truncate">{entry.adminEmail}</span>
                      <span className="text-slate-600 text-xs whitespace-nowrap">
                        {timeAgo(entry.ts)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Module Status */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-slate-400" />
                Module Status
              </h2>
              <ul className="space-y-2.5">
                {[
                  { label: 'Business Portal', status: 'Active', ok: true },
                  { label: 'Affiliate System', status: 'Active', ok: true },
                  { label: 'CRM (HubSpot)', status: 'Connected', ok: true },
                  { label: 'Loyalty System', status: 'Active', ok: true },
                  { label: 'Compliance / KYC', status: 'Pending setup', ok: false },
                  { label: 'Regulated Partners API', status: 'Pending setup', ok: false },
                ].map((m) => (
                  <li key={m.label} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{m.label}</span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        m.ok
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-slate-700 text-slate-400'
                      }`}
                    >
                      {m.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      ) : (
        !error && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-5 animate-pulse h-24" />
            ))}
          </div>
        )
      )}
    </div>
  );
}
