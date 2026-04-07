'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Upload,
  Send,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ChevronRight,
  Search,
  Filter,
} from 'lucide-react';

interface BatchSummary {
  id: string;
  fileName: string;
  status: string;
  totalPayments: number;
  validPayments: number;
  totalAmount: number;
  currency: string;
  successCount?: number;
  failCount?: number;
  createdAt: string;
  completedAt?: string;
}

interface BatchDetail {
  id: string;
  fileName: string;
  status: string;
  totalPayments: number;
  validPayments: number;
  totalAmount: number;
  currency: string;
  payments: Payment[];
  validationErrors: { row: number; field: string; message: string }[];
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  completedAt?: string;
  successCount?: number;
  failCount?: number;
  createdAt: string;
}

interface Payment {
  id: string;
  rowNumber: number;
  recipientName: string;
  amount: number;
  currency: string;
  reference: string;
  paymentType: string;
  status: string;
  failureReason?: string;
  processedAt?: string;
}

const STATUS_CFG: Record<string, { label: string; dot: string }> = {
  pending_approval: { label: 'Awaiting Approval', dot: 'bg-amber-400' },
  approved: { label: 'Approved', dot: 'bg-blue-400' },
  processing: { label: 'Processing', dot: 'bg-blue-400' },
  completed: { label: 'Completed', dot: 'bg-green-400' },
  partially_completed: { label: 'Partial', dot: 'bg-amber-400' },
  rejected: { label: 'Rejected', dot: 'bg-red-400' },
  failed: { label: 'Failed', dot: 'bg-red-400' },
  validation_failed: { label: 'Validation Error', dot: 'bg-red-400' },
};

function fmt(minor: number, currency: string) {
  const symbol = currency === 'GBP' ? '£' : '€';
  return `${symbol}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
}

function dateStr(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function PaymentsContent() {
  const searchParams = useSearchParams();
  const focusBatchId = searchParams.get('batch');

  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<BatchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    loadBatches();
  }, [statusFilter]);

  useEffect(() => {
    if (focusBatchId) loadBatchDetail(focusBatchId);
  }, [focusBatchId]);

  const loadBatches = async () => {
    setLoading(true);
    try {
      const url = `/api/business/payments?limit=50${statusFilter ? `&status=${statusFilter}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const d = await res.json();
        setBatches(d.batches || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadBatchDetail = async (batchId: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/business/payments/${batchId}`);
      if (res.ok) {
        const d = await res.json();
        setSelectedBatch(d.batch);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const filtered = batches.filter((b) =>
    search ? b.fileName.toLowerCase().includes(search.toLowerCase()) : true,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payments</h1>
          <p className="text-slate-500 text-sm mt-0.5">Send payments and track all batches</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/business/payments/new"
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold px-4 py-2.5 rounded-lg text-sm transition-colors"
          >
            <Send size={16} />
            New Payment
          </Link>
          <Link
            href="/business/payments/bulk-upload"
            className="flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-4 py-2.5 rounded-lg text-sm transition-colors"
          >
            <Upload size={16} />
            Bulk Upload
          </Link>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by filename..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <div className="relative">
          <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_CFG).map(([v, { label }]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </div>
        <button
          onClick={loadBatches}
          className="p-2.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 hover:text-slate-700"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Batch list */}
        <div className="bg-white rounded-xl border border-slate-200">
          {loading ? (
            <div className="p-10 text-center">
              <RefreshCw size={20} className="animate-spin text-slate-400 mx-auto" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <Upload size={32} className="text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-500">No batches found</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((batch) => {
                const cfg = STATUS_CFG[batch.status] || { label: batch.status, dot: 'bg-slate-400' };
                const isSelected = selectedBatch?.id === batch.id;
                return (
                  <button
                    key={batch.id}
                    onClick={() => loadBatchDetail(batch.id)}
                    className={`w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-center gap-3 ${
                      isSelected ? 'bg-amber-50 border-r-2 border-amber-500' : ''
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${cfg.dot}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{batch.fileName}</p>
                      <p className="text-xs text-slate-500">
                        {batch.validPayments} payments · {fmt(batch.totalAmount, batch.currency)}
                      </p>
                      <p className="text-xs text-slate-400">{dateStr(batch.createdAt)}</p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <span className="text-xs text-slate-500">{cfg.label}</span>
                      <ChevronRight size={14} className="text-slate-300 mt-1 ml-auto" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Batch detail */}
        <div className="bg-white rounded-xl border border-slate-200">
          {detailLoading ? (
            <div className="p-10 text-center">
              <RefreshCw size={20} className="animate-spin text-slate-400 mx-auto" />
            </div>
          ) : !selectedBatch ? (
            <div className="p-10 text-center text-slate-400">
              <ChevronRight size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Select a batch to view details</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {/* Header */}
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">{selectedBatch.fileName}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{dateStr(selectedBatch.createdAt)}</p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                      selectedBatch.status === 'completed'
                        ? 'bg-green-100 text-green-700'
                        : selectedBatch.status === 'pending_approval'
                        ? 'bg-amber-100 text-amber-700'
                        : selectedBatch.status === 'failed' || selectedBatch.status === 'rejected'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {STATUS_CFG[selectedBatch.status]?.label || selectedBatch.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-4">
                  <div>
                    <p className="text-xs text-slate-500">Payments</p>
                    <p className="font-bold text-slate-900">{selectedBatch.validPayments}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Total</p>
                    <p className="font-bold text-slate-900">{fmt(selectedBatch.totalAmount, selectedBatch.currency)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Currency</p>
                    <p className="font-bold text-slate-900">{selectedBatch.currency}</p>
                  </div>
                  {selectedBatch.successCount !== undefined && (
                    <>
                      <div>
                        <p className="text-xs text-slate-500">Succeeded</p>
                        <p className="font-bold text-green-600">{selectedBatch.successCount}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Failed</p>
                        <p className="font-bold text-red-600">{selectedBatch.failCount || 0}</p>
                      </div>
                    </>
                  )}
                </div>

                {selectedBatch.status === 'pending_approval' && (
                  <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                    <Clock size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-800">
                      Waiting for the wallet owner to approve in the lifestyle.money app. This request expires in 24 hours.
                    </p>
                  </div>
                )}

                {selectedBatch.rejectionReason && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                    <XCircle size={14} className="text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-red-800">Rejected: {selectedBatch.rejectionReason}</p>
                  </div>
                )}
              </div>

              {/* Payments table */}
              {selectedBatch.payments.length > 0 && (
                <div>
                  <div className="px-5 py-3 bg-slate-50">
                    <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Payment Lines</p>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {selectedBatch.payments.map((p) => (
                      <div key={p.id} className="px-5 py-3 flex items-center gap-3">
                        {p.status === 'completed' ? (
                          <CheckCircle2 size={14} className="text-green-500 flex-shrink-0" />
                        ) : p.status === 'failed' ? (
                          <XCircle size={14} className="text-red-500 flex-shrink-0" />
                        ) : p.status === 'processing' ? (
                          <RefreshCw size={14} className="text-blue-500 flex-shrink-0 animate-spin" />
                        ) : (
                          <AlertTriangle size={14} className="text-slate-300 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-slate-900 truncate">{p.recipientName}</p>
                          <p className="text-[10px] text-slate-400">{p.reference} · {p.paymentType.replace('_', ' ')}</p>
                          {p.failureReason && (
                            <p className="text-[10px] text-red-500 mt-0.5">{p.failureReason}</p>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 flex-shrink-0">
                          {fmt(p.amount, p.currency)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Validation errors */}
              {selectedBatch.validationErrors.length > 0 && (
                <div>
                  <div className="px-5 py-3 bg-red-50">
                    <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">
                      Validation Errors ({selectedBatch.validationErrors.length})
                    </p>
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                    {selectedBatch.validationErrors.map((e, i) => (
                      <div key={i} className="px-5 py-2.5 flex items-start gap-3">
                        <span className="text-xs font-mono bg-red-50 text-red-600 px-1.5 py-0.5 rounded flex-shrink-0">
                          R{e.row}
                        </span>
                        <p className="text-xs text-slate-600">
                          <span className="font-medium">{e.field}:</span> {e.message}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-slate-400">Loading...</div>}>
      <PaymentsContent />
    </Suspense>
  );
}
