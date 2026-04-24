'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  Building2,
  AlertTriangle,
  RefreshCw,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface PaymentLine {
  recipientName: string;
  amount: number;
  currency: string;
  reference: string;
  paymentType: string;
  recipientWalletId?: string;
}

interface ApprovalRecord {
  walletUserId: string;
  approvedAt: string;
}

interface ApprovalRequest {
  id: string;
  batchId: string;
  businessName: string;
  totalAmount: number;
  totalPayments: number;
  currency: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  payments: PaymentLine[];
  minApprovalsRequired?: number;
  approvals?: ApprovalRecord[];
}

function fmt(minor: number, currency: string) {
  const symbol = currency === 'GBP' ? '£' : '€';
  return `${symbol}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
}

function timeLeft(expiresAt: string) {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hrs > 0) return `${hrs}h ${mins}m remaining`;
  return `${mins}m remaining`;
}

function ApprovalCard({ approval, myWalletId, onRespond }: {
  approval: ApprovalRequest;
  myWalletId: string;
  onRespond: (id: string, action: 'approve' | 'reject', reason?: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [action, setAction] = useState<'idle' | 'approving' | 'rejecting' | 'done' | 'failed'>('idle');
  const [actionMessage, setActionMessage] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const expired = new Date(approval.expiresAt) < new Date();

  const selfDealingPayments = approval.payments.filter(
    (p) => p.recipientWalletId && p.recipientWalletId === myWalletId,
  );
  const minRequired = approval.minApprovalsRequired ?? 1;
  const approvedCount = approval.approvals?.length ?? 0;

  const handleApprove = async () => {
    setAction('approving');
    try {
      const res = await fetch(`/api/wallet/business-approvals/${approval.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setActionMessage(data.message || 'Approval submitted');
      setAction('done');
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed');
      setAction('failed');
    }
  };

  const handleReject = async () => {
    if (!showRejectInput) {
      setShowRejectInput(true);
      return;
    }
    setAction('rejecting');
    try {
      await onRespond(approval.id, 'reject', rejectionReason || 'Rejected by wallet owner');
      setAction('done');
    } catch {
      setAction('failed');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
      {/* Header */}
      <div className="p-5 border-b border-gray-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <Building2 size={18} className="text-amber-700" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900">{approval.businessName}</p>
            <p className="text-sm text-gray-500">
              {approval.totalPayments} payment{approval.totalPayments !== 1 ? 's' : ''} · {fmt(approval.totalAmount, approval.currency)}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${expired ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700'}`}>
              {expired ? 'Expired' : timeLeft(approval.expiresAt)}
            </span>
          </div>
        </div>
      </div>

      {/* Self-dealing warning */}
      {selfDealingPayments.length > 0 && (
        <div className="px-5 py-3 bg-red-50 border-b border-red-100 flex items-start gap-2">
          <AlertTriangle size={15} className="text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-700">
            <span className="font-semibold">Self-dealing detected:</span>{' '}
            {selfDealingPayments.length} payment{selfDealingPayments.length !== 1 ? 's' : ''} in this batch {selfDealingPayments.length !== 1 ? 'are' : 'is'} addressed to your own wallet and will be automatically blocked.
          </p>
        </div>
      )}

      {/* Dual approval progress */}
      {minRequired > 1 && (
        <div className="px-5 py-3 bg-purple-50 border-b border-purple-100">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-purple-800">Dual approval required</span>
            <span className="text-xs text-purple-600">{approvedCount}/{minRequired} approvals</span>
          </div>
          <div className="w-full bg-purple-100 rounded-full h-1.5">
            <div
              className="bg-purple-500 h-1.5 rounded-full transition-all"
              style={{ width: `${Math.min((approvedCount / minRequired) * 100, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Breakdown toggle */}
      {approval.payments.length > 0 && (
        <>
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-full flex items-center justify-between px-5 py-3 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
          >
            <span>View payment breakdown</span>
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {expanded && (
            <div className="border-t border-gray-100 max-h-56 overflow-y-auto divide-y divide-gray-50">
              {approval.payments.map((p, i) => (
                <div key={i} className="px-5 py-2.5 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{p.recipientName}</p>
                    <p className="text-xs text-gray-400">{p.reference} · {p.paymentType.replace('_', ' ')}</p>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 flex-shrink-0">{fmt(p.amount, p.currency)}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Actions */}
      <div className="p-4 border-t border-gray-100">
        {action === 'done' ? (
          <div className="flex items-center justify-center gap-2 py-2 text-green-600">
            <CheckCircle2 size={18} />
            <span className="text-sm font-medium">{actionMessage || 'Response submitted'}</span>
          </div>
        ) : action === 'failed' ? (
          <div className="flex items-center justify-center gap-2 py-2 text-red-600">
            <XCircle size={18} />
            <span className="text-sm font-medium">{actionMessage || 'Failed — please try again'}</span>
          </div>
        ) : expired ? (
          <p className="text-center text-sm text-gray-400 py-2">This approval request has expired</p>
        ) : (
          <div className="space-y-3">
            {showRejectInput && (
              <input
                type="text"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason for rejection (optional)"
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-300"
              />
            )}
            <div className="flex gap-3">
              <button
                onClick={handleReject}
                disabled={action === 'approving' || action === 'rejecting'}
                className="flex-1 flex items-center justify-center gap-2 py-3 border border-red-200 text-red-600 rounded-xl text-sm font-medium hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                {action === 'rejecting' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <XCircle size={16} />
                )}
                {showRejectInput ? 'Confirm Reject' : 'Reject'}
              </button>
              <button
                onClick={handleApprove}
                disabled={action === 'approving' || action === 'rejecting'}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {action === 'approving' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                Approve
              </button>
            </div>
            {showRejectInput && (
              <button
                onClick={() => { setShowRejectInput(false); setRejectionReason(''); }}
                className="w-full text-xs text-gray-400 hover:text-gray-600"
              >
                Cancel
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ApprovalsPage() {
  const router = useRouter();
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [myWalletId, setMyWalletId] = useState('');

  const loadApprovals = async () => {
    try {
      const res = await fetch('/api/wallet/business-approvals');
      if (res.status === 401) {
        router.push('/');
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setApprovals(d.approvals || []);
      } else {
        setError('Failed to load approvals');
      }
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/wallet/me').then((r) => r.json()).then((d) => {
      if (d.walletId) setMyWalletId(d.walletId);
    }).catch(() => {});
    loadApprovals();
    const interval = setInterval(loadApprovals, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleRespond = async (id: string, action: 'approve' | 'reject', reason?: string) => {
    const res = await fetch(`/api/wallet/business-approvals/${id}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(action === 'reject' ? { reason } : {}),
    });
    if (!res.ok) {
      const d = await res.json();
      throw new Error(d.error || 'Failed');
    }
    // Refresh after a brief delay
    setTimeout(loadApprovals, 1000);
  };

  const pending = approvals.filter((a) => a.status === 'pending' && new Date(a.expiresAt) > new Date());

  return (
    <div
      className="min-h-screen"
      style={{ background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)' }}
    >
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 pt-safe-top" style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}>
        <div className="flex items-center gap-3 pb-3">
          <Link
            href="/dashboard"
            className="w-9 h-9 rounded-full bg-white/10 backdrop-blur flex items-center justify-center"
          >
            <ChevronLeft size={20} className="text-white" />
          </Link>
          <div className="flex-1">
            <h1 className="text-white font-bold text-lg leading-tight">Payment Approvals</h1>
            <p className="text-white/60 text-xs">Business payments requiring your sign-off</p>
          </div>
          <button
            onClick={loadApprovals}
            className="w-9 h-9 rounded-full bg-white/10 backdrop-blur flex items-center justify-center"
          >
            <RefreshCw size={16} className={`text-white ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="px-4 pb-8 space-y-4">
        {/* Badge */}
        {pending.length > 0 && (
          <div className="flex items-center gap-3 bg-amber-500/20 border border-amber-400/30 rounded-2xl px-4 py-3">
            <AlertTriangle size={18} className="text-amber-400 flex-shrink-0" />
            <p className="text-amber-200 text-sm">
              <span className="font-bold">{pending.length}</span> payment batch{pending.length !== 1 ? 'es' : ''} need your approval
            </p>
          </div>
        )}

        {error && (
          <div className="bg-red-500/20 border border-red-400/30 rounded-2xl px-4 py-3">
            <p className="text-red-200 text-sm">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 size={32} className="animate-spin text-white/40" />
          </div>
        ) : approvals.length === 0 ? (
          <div className="text-center py-16">
            <CheckCircle2 size={48} className="text-white/20 mx-auto mb-4" />
            <p className="text-white/60 text-lg font-medium">All caught up</p>
            <p className="text-white/40 text-sm mt-1">No pending payment approvals</p>
          </div>
        ) : (
          <div className="space-y-4">
            {approvals.map((approval) => (
              <ApprovalCard key={approval.id} approval={approval} myWalletId={myWalletId} onRespond={handleRespond} />
            ))}
          </div>
        )}

        {approvals.length > 0 && pending.length === 0 && (
          <div className="text-center">
            <p className="text-white/40 text-xs">All pending approvals have been actioned</p>
          </div>
        )}
      </div>
    </div>
  );
}
