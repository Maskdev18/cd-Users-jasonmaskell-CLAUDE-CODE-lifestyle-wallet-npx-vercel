'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import type { Transaction } from '@/types/wallet';

function isIncoming(type: Transaction['type']) {
  return ['deposit', 'transfer_in', 'refund'].includes(type);
}
function fmtAmt(n: number) { return (n / 100).toFixed(2); }
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
const TYPE_LABEL: Record<string, string> = {
  deposit: 'Deposit', payment: 'Payment', transfer_in: 'Transfer In',
  transfer_out: 'Transfer Out', withdrawal: 'Withdrawal', refund: 'Refund',
  loyalty_redemption: 'Points Redemption',
};

function PrintContent() {
  const params = useSearchParams();
  const year   = parseInt(params.get('year')  ?? '');
  const month  = parseInt(params.get('month') ?? '');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accountName, setAccountName]   = useState('');
  const [walletId, setWalletId]         = useState('');
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');

  useEffect(() => {
    if (!year || !month) { setError('Invalid date'); setLoading(false); return; }
    Promise.all([
      fetch('/api/wallet/me').then((r) => r.json()),
      fetch('/api/wallet/transactions?limit=500').then((r) => r.json()),
    ]).then(([me, txData]) => {
      const u = me.user;
      setAccountName(u ? `${u.firstName} ${u.lastName}` : 'Personal Account');
      setWalletId(u?.id ?? '');
      const filtered = (txData.transactions ?? []).filter((tx: Transaction) => {
        const d = new Date(tx.createdAt);
        return d.getFullYear() === year && d.getMonth() + 1 === month && tx.status === 'completed';
      }).sort((a: Transaction, b: Transaction) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      setTransactions(filtered);
    }).catch(() => setError('Failed to load statement')).finally(() => setLoading(false));
  }, [year, month]);

  useEffect(() => {
    if (!loading && !error) {
      setTimeout(() => window.print(), 600);
    }
  }, [loading, error]);

  const monthLabel = !isNaN(year) && !isNaN(month)
    ? new Date(year, month - 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : '';

  const totalIn  = transactions.filter((t) => isIncoming(t.type)).reduce((s, t) => s + t.amount, 0);
  const totalOut = transactions.filter((t) => !isIncoming(t.type)).reduce((s, t) => s + t.amount, 0);

  if (loading) return <div style={{ fontFamily: 'Arial', padding: 40, color: '#555' }}>Preparing statement…</div>;
  if (error)   return <div style={{ fontFamily: 'Arial', padding: 40, color: '#c00' }}>{error}</div>;

  return (
    <>
      <style>{`
        @page { margin: 20mm; }
        @media print {
          .no-print { display: none !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
        body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #1a1a1a; margin: 0; padding: 0; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #1a1a2e; color: white; padding: 7px 10px; text-align: left; font-size: 10px; }
        td { padding: 6px 10px; border-bottom: 1px solid #e8e8e8; vertical-align: top; }
        tr:nth-child(even) td { background: #fafafa; }
        .in  { color: #16a34a; font-weight: 600; }
        .out { color: #1a1a2e; }
        .summary { background: #f5f5f5; border: 1px solid #ddd; border-radius: 6px; padding: 14px 16px; margin-bottom: 24px; display: flex; gap: 40px; }
        .summary-item label { font-size: 10px; color: #666; display: block; margin-bottom: 2px; }
        .summary-item span  { font-size: 14px; font-weight: 700; }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e', letterSpacing: -0.5 }}>
            lifestyle.<span style={{ color: '#F5A623' }}>money</span>
          </div>
          <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>Personal Account Statement</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 10, color: '#555', lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#1a1a2e' }}>{accountName}</div>
          {walletId && <div>Wallet ID: {walletId}</div>}
          <div style={{ marginTop: 4, fontWeight: 600 }}>Period: {monthLabel}</div>
          <div>Generated: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>
      </div>

      <hr style={{ border: 'none', borderTop: '2px solid #F5A623', marginBottom: 20 }} />

      {/* Summary */}
      <div className="summary">
        <div className="summary-item">
          <label>Total Money In</label>
          <span className="in">+£{fmtAmt(totalIn)}</span>
        </div>
        <div className="summary-item">
          <label>Total Money Out</label>
          <span className="out">-£{fmtAmt(totalOut)}</span>
        </div>
        <div className="summary-item">
          <label>Transactions</label>
          <span>{transactions.length}</span>
        </div>
      </div>

      {/* Transactions table */}
      {transactions.length === 0 ? (
        <p style={{ color: '#888', textAlign: 'center', padding: '32px 0' }}>No transactions in this period.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Time</th>
              <th>Reference</th>
              <th>Description</th>
              <th>Type</th>
              <th>Currency</th>
              <th style={{ textAlign: 'right' }}>Money In</th>
              <th style={{ textAlign: 'right' }}>Money Out</th>
              <th style={{ textAlign: 'right' }}>Points</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => {
              const incoming = isIncoming(tx.type);
              return (
                <tr key={tx.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(tx.createdAt)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtTime(tx.createdAt)}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 10 }}>{tx.reference}</td>
                  <td>{tx.description}</td>
                  <td style={{ color: '#666' }}>{TYPE_LABEL[tx.type] ?? tx.type}</td>
                  <td>{tx.currency}</td>
                  <td style={{ textAlign: 'right' }} className={incoming ? 'in' : ''}>{incoming ? `+${fmtAmt(tx.amount)}` : ''}</td>
                  <td style={{ textAlign: 'right' }} className={!incoming ? 'out' : ''}>{!incoming ? `-${fmtAmt(tx.amount)}` : ''}</td>
                  <td style={{ textAlign: 'right', color: '#F5A623' }}>{tx.loyaltyPointsEarned ? `+${tx.loyaltyPointsEarned}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* Footer */}
      <div style={{ marginTop: 32, fontSize: 9, color: '#999', borderTop: '1px solid #eee', paddingTop: 12 }}>
        This statement is provided by Lifestyle Money. Lifestyle Money is a trading name of [Company Ltd], authorised and regulated by the Financial Conduct Authority (FCA). For queries contact support@lifestyle.money.
      </div>

      {/* Print button — hidden on print */}
      <div className="no-print" style={{ marginTop: 32, textAlign: 'center' }}>
        <button onClick={() => window.print()}
          style={{ background: '#1a1a2e', color: 'white', border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
          Save as PDF / Print
        </button>
      </div>
    </>
  );
}

export default function StatementPrintPage() {
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 24px 40px' }}>
      <Suspense fallback={<div style={{ fontFamily: 'Arial', padding: 40 }}>Loading…</div>}>
        <PrintContent />
      </Suspense>
    </div>
  );
}
