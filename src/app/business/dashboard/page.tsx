'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Upload,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  BadgePoundSterling,
  Euro,
  Users,
} from 'lucide-react';

interface Account {
  currency: string;
  display: string;
  balance: number;
  type: string;
}

interface BatchSummary {
  id: string;
  fileName: string;
  status: string;
  totalPayments: number;
  totalAmount: number;
  currency: string;
  createdAt: string;
  successCount?: number;
  failCount?: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pending_approval: { label: 'Awaiting Approval', color: 'text-amber-600 bg-amber-50', icon: Clock },
  approved: { label: 'Approved', color: 'text-blue-600 bg-blue-50', icon: CheckCircle2 },
  processing: { label: 'Processing', color: 'text-blue-600 bg-blue-50', icon: RefreshCw },
  completed: { label: 'Completed', color: 'text-green-600 bg-green-50', icon: CheckCircle2 },
  partially_completed: { label: 'Partial', color: 'text-amber-600 bg-amber-50', icon: AlertTriangle },
  rejected: { label: 'Rejected', color: 'text-red-600 bg-red-50', icon: XCircle },
  failed: { label: 'Failed', color: 'text-red-600 bg-red-50', icon: XCircle },
  validation_failed: { label: 'Validation Error', color: 'text-red-600 bg-red-50', icon: XCircle },
};

function fmt(minor: number, currency: string) {
  const symbol = currency === 'GBP' ? '£' : '€';
  return `${symbol}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function BusinessDashboard() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [accRes, payRes] = await Promise.all([
          fetch('/api/business/accounts'),
          fetch('/api/business/payments?limit=5'),
        ]);
        if (accRes.ok) {
          const d = await accRes.json();
          setAccounts(d.accounts || []);
        }
        if (payRes.ok) {
          const d = await payRes.json();
          setBatches(d.batches || []);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Stats
  const totalBatches = batches.length;
  const pendingBatches = batches.filter((b) => b.status === 'pending_approval').length;
  const completedBatches = batches.filter((b) => b.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">Manage your business payments</p>
        </div>
        <Link
          href="/business/payments/bulk-upload"
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold px-4 py-2.5 rounded-lg text-sm transition-colors"
        >
          <Upload size={16} />
          Bulk Upload
        </Link>
      </div>

      {/* Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {loading
          ? [0, 1].map((i) => (
              <div key={i} className="bg-white rounded-xl p-6 border border-slate-200 animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-24 mb-3" />
                <div className="h-8 bg-slate-200 rounded w-36" />
              </div>
            ))
          : accounts.map((acc) => (
              <div
                key={acc.currency}
                className={`rounded-xl p-6 border text-white ${
                  acc.currency === 'GBP'
                    ? 'bg-gradient-to-br from-blue-600 to-blue-800 border-blue-700'
                    : 'bg-gradient-to-br from-amber-500 to-orange-600 border-amber-600'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm opacity-80">{acc.type}</p>
                  {acc.currency === 'GBP' ? (
                    <BadgePoundSterling size={18} className="opacity-60" />
                  ) : (
                    <Euro size={18} className="opacity-60" />
                  )}
                </div>
                <p className="text-3xl font-bold">{acc.display}</p>
                <p className="text-xs opacity-60 mt-1">{acc.currency} Account</p>
              </div>
            ))}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Batches', value: totalBatches, color: 'text-slate-900', icon: TrendingUp },
          { label: 'Awaiting Approval', value: pendingBatches, color: 'text-amber-600', icon: Clock },
          { label: 'Completed', value: completedBatches, color: 'text-green-600', icon: CheckCircle2 },
        ].map(({ label, value, color, icon: Icon }) => (
          <div key={label} className="bg-white rounded-xl p-4 border border-slate-200">
            <div className="flex items-center gap-2 mb-2">
              <Icon size={14} className={color} />
              <p className="text-xs text-slate-500">{label}</p>
            </div>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Pending approval alert */}
      {pendingBatches > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-900">
              {pendingBatches} payment batch{pendingBatches !== 1 ? 'es' : ''} awaiting wallet approval
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Your wallet owner must approve these payments in the lifestyle.money app before they can be processed.
            </p>
          </div>
          <Link href="/business/payments" className="text-xs font-medium text-amber-700 hover:text-amber-900 flex-shrink-0">
            View
          </Link>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/business/payments/bulk-upload"
          className="bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-300 hover:shadow-sm transition-all group"
        >
          <div className="w-10 h-10 bg-amber-50 rounded-lg flex items-center justify-center mb-3 group-hover:bg-amber-100 transition-colors">
            <Upload size={20} className="text-amber-600" />
          </div>
          <h3 className="font-semibold text-slate-900 text-sm">Bulk Payment Upload</h3>
          <p className="text-xs text-slate-500 mt-1">Upload CSV or Excel file to make multiple payments at once</p>
          <div className="flex items-center gap-1 text-amber-600 text-xs font-medium mt-3">
            Upload file <ArrowRight size={12} />
          </div>
        </Link>

        <Link
          href="/business/accounts"
          className="bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-300 hover:shadow-sm transition-all group"
        >
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mb-3 group-hover:bg-blue-100 transition-colors">
            <TrendingUp size={20} className="text-blue-600" />
          </div>
          <h3 className="font-semibold text-slate-900 text-sm">Account Details</h3>
          <p className="text-xs text-slate-500 mt-1">View account numbers, IBANs, and deposit instructions</p>
          <div className="flex items-center gap-1 text-blue-600 text-xs font-medium mt-3">
            View accounts <ArrowRight size={12} />
          </div>
        </Link>
      </div>

      {/* Refer a Business banner */}
      <Link
        href="/business/referrals"
        className="block rounded-xl overflow-hidden group"
        style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 60%, #1e3a5f 100%)' }}
      >
        <div className="flex items-center gap-4 p-5">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0 group-hover:bg-white/20 transition-colors">
            <Users size={22} className="text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-sm">Refer a Business — Earn 5%</p>
            <p className="text-slate-400 text-xs mt-0.5">
              Share your unique BIZ- code. Earn 5% of platform fees on every business you refer.
            </p>
          </div>
          <div className="flex items-center gap-1 text-amber-400 text-xs font-medium flex-shrink-0">
            Start <ArrowRight size={12} />
          </div>
        </div>
      </Link>

      {/* Recent batches */}
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900 text-sm">Recent Payment Batches</h2>
          <Link href="/business/payments" className="text-xs text-amber-600 hover:text-amber-700 font-medium">
            View all
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw size={20} className="animate-spin text-slate-400 mx-auto" />
          </div>
        ) : batches.length === 0 ? (
          <div className="p-8 text-center">
            <Upload size={32} className="text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No payment batches yet</p>
            <Link
              href="/business/payments/bulk-upload"
              className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium mt-2 hover:text-amber-700"
            >
              Upload your first batch <ArrowRight size={12} />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {batches.map((batch) => {
              const cfg = STATUS_CONFIG[batch.status] || {
                label: batch.status,
                color: 'text-slate-600 bg-slate-50',
                icon: Clock,
              };
              const Icon = cfg.icon;
              return (
                <Link
                  key={batch.id}
                  href={`/business/payments?batch=${batch.id}`}
                  className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors"
                >
                  <div className={`p-2 rounded-lg ${cfg.color}`}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{batch.fileName}</p>
                    <p className="text-xs text-slate-500">
                      {batch.totalPayments} payments · {fmt(batch.totalAmount, batch.currency)} · {timeAgo(batch.createdAt)}
                    </p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${cfg.color}`}>
                    {cfg.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
