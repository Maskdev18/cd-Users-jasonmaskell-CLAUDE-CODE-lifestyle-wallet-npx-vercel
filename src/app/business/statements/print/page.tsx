'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import type { BulkPayment } from '@/types/business';

function fmtAmt(n: number) { return (n / 100).toFixed(2); }
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

interface PaymentRow {
  date: string;
  batchRef: string;
  payment: BulkPayment;
}

function PrintContent() {
  const params = useSearchParams();
  const year   = parseInt(params.get('year')  ?? '');
  const month  = parseInt(params.get('month') ?? '');
  const [rows, setRows]             = useState<PaymentRow[]>([]);
  const [businessName, setBusiness] = useState('');
  const [businessId, setBusinessId] = useState('');
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');

  useEffect(() => {
    if (!year || !month) { setError('Invalid date'); setLoading(false); return; }
    Promise.all([
      fetch('/api/business/auth/me').then((r) => r.json()),
      fetch(`/api/business/statements/download?year=${year}&month=${month}&format=csv`),
    ]).then(async ([me]) => {
      setBusiness(me.business?.businessName ?? 'Business Account');
      setBusinessId(me.business?.id ?? '');
      // Re-fetch raw payment data
      const batchRes = await fetch(`/api/business/payments?limit=200`);
      const batchData = await batchRes.json();
      const collected: PaymentRow[] = [];
      for (const batch of batchData.batches ?? []) {
        if (!['completed', 'partially_completed'].includes(batch.status)) continue;
        const completedAt = batch.completedAt ?? batch.updatedAt ?? batch.createdAt;
        const d = new Date(completedAt);
        if (d.getFullYear() !== year || d.getMonth() + 1 !== month) continue;
        // fetch full batch details
        const detailRes = await fetch(`/api/business/payments/${batch.id}`);
        if (!detailRes.ok) continue;
        const detail = await detailRes.json();
        for (const p of detail.batch?.payments ?? []) {
          if (p.status === 'completed') {
            collected.push({ date: completedAt, batchRef: batch.id.slice(0, 12), payment: p });
          }
        }
      }
      collected.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      setRows(collected);
    }).catch(() => setError('Failed to load statement')).finally(() => setLoading(false));
  }, [year, month]);

  useEffect(() => {
    if (!loading && !error) setTimeout(() => window.print(), 600);
  }, [loading, error]);

  const monthLabel = !isNaN(year) && !isNaN(month)
    ? new Date(year, month - 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : '';
  const totalOut = rows.reduce((s, r) => s + r.payment.amount, 0);

  if (loading) return <div style={{ fontFamily: 'Arial', padding: 40, color: '#555' }}>Preparing statement…</div>;
  if (error)   return <div style={{ fontFamily: 'Arial', padding: 40, color: '#c00' }}>{error}</div>;

  return (
    <>
      <style>{`
        @page { margin: 20mm; }
        @media print { .no-print { display: none !important; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #1a1a1a; margin: 0; padding: 0; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #1a1a2e; color: white; padding: 7px 10px; text-align: left; font-size: 10px; }
        td { padding: 6px 10px; border-bottom: 1px solid #e8e8e8; vertical-align: top; }
        tr:nth-child(even) td { background: #fafafa; }
        .summary { background: #f5f5f5; border: 1px solid #ddd; border-radius: 6px; padding: 14px 16px; margin-bottom: 24px; display: flex; gap: 40px; }
        .summary-item label { font-size: 10px; color: #666; display: block; margin-bottom: 2px; }
        .summary-item span  { font-size: 14px; font-weight: 700; }
      `}</style>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e', letterSpacing: -0.5 }}>
            lifestyle.<span style={{ color: '#F5A623' }}>money</span>
          </div>
          <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>Business Account Statement</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 10, color: '#555', lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#1a1a2e' }}>{businessName}</div>
          {businessId && <div>Account ID: {businessId.slice(0, 16)}</div>}
          <div style={{ marginTop: 4, fontWeight: 600 }}>Period: {monthLabel}</div>
          <div>Generated: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>
      </div>

      <hr style={{ border: 'none', borderTop: '2px solid #F5A623', marginBottom: 20 }} />

      <div className="summary">
        <div className="summary-item">
          <label>Total Payments Out</label>
          <span>£{fmtAmt(totalOut)}</span>
        </div>
        <div className="summary-item">
          <label>Transactions</label>
          <span>{rows.length}</span>
        </div>
      </div>

      {rows.length === 0 ? (
        <p style={{ color: '#888', textAlign: 'center', padding: '32px 0' }}>No completed payments in this period.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Batch Ref</th>
              <th>Reference</th>
              <th>Recipient</th>
              <th>Type</th>
              <th>Currency</th>
              <th style={{ textAlign: 'right' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ date, batchRef, payment }) => (
              <tr key={payment.id}>
                <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(date)}</td>
                <td style={{ fontFamily: 'monospace', fontSize: 10 }}>{batchRef}</td>
                <td style={{ fontFamily: 'monospace', fontSize: 10 }}>{payment.reference}</td>
                <td>{payment.recipientName}</td>
                <td style={{ color: '#666' }}>{payment.paymentType.replace(/_/g, ' ')}</td>
                <td>{payment.currency}</td>
                <td style={{ textAlign: 'right', fontWeight: 600 }}>-{fmtAmt(payment.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div style={{ marginTop: 32, fontSize: 9, color: '#999', borderTop: '1px solid #eee', paddingTop: 12 }}>
        This statement is provided by Lifestyle Money. Lifestyle Money is a trading name of [Company Ltd], authorised and regulated by the Financial Conduct Authority (FCA). For queries contact support@lifestyle.money.
      </div>

      <div className="no-print" style={{ marginTop: 32, textAlign: 'center' }}>
        <button onClick={() => window.print()}
          style={{ background: '#1a1a2e', color: 'white', border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
          Save as PDF / Print
        </button>
      </div>
    </>
  );
}

export default function BusinessStatementPrintPage() {
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 24px 40px' }}>
      <Suspense fallback={<div style={{ fontFamily: 'Arial', padding: 40 }}>Loading…</div>}>
        <PrintContent />
      </Suspense>
    </div>
  );
}
