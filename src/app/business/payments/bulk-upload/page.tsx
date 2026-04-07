'use client';

import { useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  X,
  ChevronLeft,
  Loader2,
  Info,
  RefreshCw,
} from 'lucide-react';

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

interface UploadResult {
  batchId: string;
  approvalId?: string;
  status: string;
  totalRows: number;
  validPayments: number;
  totalAmount: number;
  currency: string;
  validationErrors: ValidationError[];
  message: string;
}

interface BatchStatus {
  status: string;
  successCount?: number;
  failCount?: number;
  completedAt?: string;
}

function fmt(minor: number, currency: string) {
  const symbol = currency === 'GBP' ? '£' : '€';
  return `${symbol}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
}

export default function BulkUploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [batchStatus, setBatchStatus] = useState<BatchStatus | null>(null);
  const [polling, setPolling] = useState(false);

  const handleFile = (f: File) => {
    const ok = f.name.endsWith('.csv') || f.name.endsWith('.xlsx') || f.name.endsWith('.xls');
    if (!ok) {
      alert('Please upload a CSV or Excel (.xlsx) file.');
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      alert('File must be under 5MB.');
      return;
    }
    setFile(f);
    setResult(null);
    setBatchStatus(null);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, []);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/business/payments/bulk', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setResult(data);

      // Start polling for status if payments are queued
      if (data.batchId && data.validPayments > 0) {
        pollBatchStatus(data.batchId);
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const pollBatchStatus = async (batchId: string) => {
    setPolling(true);
    const TERMINAL = ['completed', 'partially_completed', 'failed', 'rejected', 'validation_failed'];
    let attempts = 0;

    const check = async () => {
      try {
        const res = await fetch(`/api/business/payments/${batchId}`);
        if (res.ok) {
          const d = await res.json();
          setBatchStatus(d.batch);
          if (TERMINAL.includes(d.batch.status)) {
            setPolling(false);
            return;
          }
        }
      } catch {}

      attempts++;
      if (attempts < 120) {
        // Poll for up to 10 min
        setTimeout(check, 5000);
      } else {
        setPolling(false);
      }
    };

    setTimeout(check, 3000);
  };

  const statusColor = (status: string) => {
    if (status === 'completed') return 'text-green-600 bg-green-50 border-green-200';
    if (status === 'partially_completed') return 'text-amber-600 bg-amber-50 border-amber-200';
    if (status === 'pending_approval') return 'text-blue-600 bg-blue-50 border-blue-200';
    if (status === 'processing' || status === 'approved') return 'text-blue-600 bg-blue-50 border-blue-200';
    if (status === 'failed' || status === 'rejected') return 'text-red-600 bg-red-50 border-red-200';
    return 'text-slate-600 bg-slate-50 border-slate-200';
  };

  const displayStatus = batchStatus?.status || result?.status;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/business/dashboard"
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
        >
          <ChevronLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bulk Payment Upload</h1>
          <p className="text-slate-500 text-sm">Upload CSV or Excel file with payment instructions</p>
        </div>
      </div>

      {/* Template download */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
        <Info size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="text-sm font-medium text-blue-900">Use our template for best results</p>
          <p className="text-xs text-blue-700 mt-0.5">
            Download the CSV template with the correct column headers. Maximum 500 payments per file, £/€10,000 per payment.
          </p>
        </div>
        <a
          href="/api/business/payments/template"
          download
          className="flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 bg-white border border-blue-200 px-3 py-1.5 rounded-lg flex-shrink-0 transition-colors"
        >
          <Download size={14} />
          Template
        </a>
      </div>

      {/* Drop zone */}
      {!result && (
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={() => setDragging(false)}
          onClick={() => !file && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-10 text-center transition-all cursor-pointer ${
            dragging
              ? 'border-amber-400 bg-amber-50'
              : file
              ? 'border-green-300 bg-green-50'
              : 'border-slate-300 hover:border-amber-300 hover:bg-amber-50/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />

          {file ? (
            <div className="flex items-center justify-center gap-3">
              <FileSpreadsheet size={36} className="text-green-600" />
              <div className="text-left">
                <p className="font-semibold text-slate-900 text-sm">{file.name}</p>
                <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                }}
                className="ml-2 p-1 rounded-full hover:bg-red-100 text-slate-400 hover:text-red-500"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <>
              <Upload size={40} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-700 font-medium text-sm">Drop your file here or click to browse</p>
              <p className="text-xs text-slate-400 mt-1">Supports CSV and Excel (.xlsx) · Max 5MB · 500 rows</p>
            </>
          )}
        </div>
      )}

      {/* Upload button */}
      {file && !result && (
        <button
          onClick={handleUpload}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-slate-900 font-semibold py-3 rounded-xl transition-colors"
        >
          {uploading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Validating & uploading...
            </>
          ) : (
            <>
              <Upload size={18} />
              Validate & Upload
            </>
          )}
        </button>
      )}

      {/* Result */}
      {result && (
        <div className="space-y-4">
          {/* Summary card */}
          <div className={`border rounded-xl p-5 ${statusColor(displayStatus || '')}`}>
            <div className="flex items-start gap-3">
              {displayStatus === 'completed' && <CheckCircle2 size={20} className="flex-shrink-0 mt-0.5" />}
              {(displayStatus === 'pending_approval' || displayStatus === 'approved') && (
                <Clock size={20} className="flex-shrink-0 mt-0.5" />
              )}
              {(displayStatus === 'processing') && (
                <RefreshCw size={20} className="flex-shrink-0 animate-spin mt-0.5" />
              )}
              {(displayStatus === 'failed' || displayStatus === 'rejected' || displayStatus === 'validation_failed') && (
                <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
              )}

              <div className="flex-1">
                <p className="font-semibold text-sm">{result.message}</p>

                <div className="grid grid-cols-3 gap-3 mt-4">
                  <div>
                    <p className="text-xs opacity-70">Total Rows</p>
                    <p className="font-bold text-lg">{result.totalRows}</p>
                  </div>
                  <div>
                    <p className="text-xs opacity-70">Valid Payments</p>
                    <p className="font-bold text-lg">{result.validPayments}</p>
                  </div>
                  <div>
                    <p className="text-xs opacity-70">Total Amount</p>
                    <p className="font-bold text-lg">{fmt(result.totalAmount, result.currency)}</p>
                  </div>
                </div>

                {batchStatus && (
                  <div className="mt-4 pt-4 border-t border-current/20">
                    <p className="text-xs opacity-70 mb-2">Processing status</p>
                    <div className="flex items-center gap-4">
                      {polling && (
                        <div className="flex items-center gap-1.5 text-xs">
                          <RefreshCw size={12} className="animate-spin" />
                          Checking for updates...
                        </div>
                      )}
                      {batchStatus.successCount !== undefined && (
                        <>
                          <span className="text-xs">✓ {batchStatus.successCount} succeeded</span>
                          {(batchStatus.failCount ?? 0) > 0 && (
                            <span className="text-xs">✗ {batchStatus.failCount} failed</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}

                {displayStatus === 'pending_approval' && (
                  <div className="mt-4 p-3 bg-white/50 rounded-lg">
                    <p className="text-xs font-medium">Waiting for wallet approval</p>
                    <p className="text-xs opacity-80 mt-0.5">
                      The wallet owner has been notified. They must open the lifestyle.money app to approve or reject these payments. The request expires in 24 hours.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Validation errors */}
          {result.validationErrors.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl">
              <div className="p-4 border-b border-slate-100 flex items-center gap-2">
                <AlertCircle size={16} className="text-red-500" />
                <h3 className="font-semibold text-sm text-slate-900">
                  {result.validationErrors.length} Validation Error{result.validationErrors.length !== 1 ? 's' : ''}
                </h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {result.validationErrors.map((err, i) => (
                  <div key={i} className="px-4 py-2.5 flex items-start gap-3">
                    <span className="text-xs font-mono bg-red-50 text-red-600 px-2 py-0.5 rounded flex-shrink-0">
                      Row {err.row}
                    </span>
                    <div>
                      <span className="text-xs font-medium text-slate-700">{err.field}: </span>
                      <span className="text-xs text-slate-500">{err.message}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload another */}
          <button
            onClick={() => {
              setFile(null);
              setResult(null);
              setBatchStatus(null);
              setPolling(false);
            }}
            className="w-full py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:border-amber-300 hover:text-amber-700 transition-colors"
          >
            Upload another file
          </button>
        </div>
      )}

      {/* Payment format guide */}
      {!result && (
        <div className="bg-white border border-slate-200 rounded-xl">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-semibold text-sm text-slate-900">Payment Format Guide</h3>
          </div>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  type: 'faster_payments',
                  label: 'UK Bank Transfer',
                  fields: ['recipient_name', 'amount', 'currency (GBP)', 'reference', 'account_number', 'sort_code'],
                },
                {
                  type: 'sepa',
                  label: 'SEPA (Euro)',
                  fields: ['recipient_name', 'amount', 'currency (EUR)', 'reference', 'iban', 'bic'],
                },
                {
                  type: 'wallet_transfer',
                  label: 'Wallet Transfer',
                  fields: ['recipient_name', 'amount', 'currency', 'reference', 'recipient_wallet_id OR recipient_email'],
                },
              ].map((type) => (
                <div key={type.type} className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-900 mb-2">{type.label}</p>
                  <p className="text-[10px] font-mono text-slate-400 mb-1.5">payment_type: {type.type}</p>
                  <ul className="space-y-0.5">
                    {type.fields.map((f) => (
                      <li key={f} className="text-[10px] text-slate-500 flex items-center gap-1">
                        <span className="w-1 h-1 bg-slate-400 rounded-full flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="text-xs text-slate-400">
              * All amounts in decimal format (e.g. 150.00). References max 18 characters.
              Mixed currencies not allowed within a single batch.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
