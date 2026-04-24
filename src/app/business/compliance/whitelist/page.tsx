'use client';

import { useState, useEffect } from 'react';
import { ListChecks, Plus, Trash2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { WhitelistedPayee } from '@/types/compliance';

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  faster_payments: 'Faster Payments',
  sepa: 'SEPA',
  wallet_transfer: 'Wallet Transfer',
};

export default function WhitelistPage() {
  const [payees, setPayees] = useState<WhitelistedPayee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    paymentType: 'faster_payments' as WhitelistedPayee['paymentType'],
    accountNumber: '',
    sortCode: '',
    iban: '',
    walletId: '',
    note: '',
  });

  async function load() {
    setLoading(true);
    const res = await fetch('/api/business/compliance/whitelist');
    const data = await res.json();
    setPayees(data.payees ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await fetch('/api/business/compliance/whitelist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (res.ok) {
      setPayees((p) => [data.payee, ...p]);
      setShowForm(false);
      setForm({ name: '', paymentType: 'faster_payments', accountNumber: '', sortCode: '', iban: '', walletId: '', note: '' });
    } else {
      setError(data.error || 'Failed to add payee');
    }
    setSaving(false);
  }

  async function remove(id: string) {
    if (!confirm('Remove this payee from the whitelist?')) return;
    await fetch(`/api/business/compliance/whitelist/${id}`, { method: 'DELETE' });
    setPayees((p) => p.filter((x) => x.id !== id));
  }

  function payeeDetail(p: WhitelistedPayee) {
    if (p.paymentType === 'faster_payments') return `A/C: ${p.accountNumber} · Sort: ${p.sortCode}`;
    if (p.paymentType === 'sepa') return `IBAN: ${p.iban}`;
    return `Wallet/Email: ${p.walletId}`;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/business/compliance" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <ListChecks className="h-7 w-7 text-green-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payment Whitelist</h1>
          <p className="text-gray-500 text-sm">Pre-approved recipients for bulk payments</p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700"
        >
          <Plus className="h-4 w-4" />
          Add Payee
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">Add Whitelisted Payee</h2>
          {error && <p className="text-red-600 text-sm">{error}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                placeholder="John Smith"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Payment Type</label>
              <select
                value={form.paymentType}
                onChange={(e) => setForm((f) => ({ ...f, paymentType: e.target.value as WhitelistedPayee['paymentType'] }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="faster_payments">Faster Payments (GBP)</option>
                <option value="sepa">SEPA (EUR)</option>
                <option value="wallet_transfer">Wallet Transfer</option>
              </select>
            </div>

            {form.paymentType === 'faster_payments' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
                  <input
                    required
                    value={form.accountNumber}
                    onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder="12345678"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sort Code</label>
                  <input
                    required
                    value={form.sortCode}
                    onChange={(e) => setForm((f) => ({ ...f, sortCode: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder="20-00-00"
                  />
                </div>
              </>
            )}

            {form.paymentType === 'sepa' && (
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">IBAN</label>
                <input
                  required
                  value={form.iban}
                  onChange={(e) => setForm((f) => ({ ...f, iban: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  placeholder="DE89370400440532013000"
                />
              </div>
            )}

            {form.paymentType === 'wallet_transfer' && (
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Wallet ID or Email</label>
                <input
                  required
                  value={form.walletId}
                  onChange={(e) => setForm((f) => ({ ...f, walletId: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  placeholder="wallet_abc123 or email@example.com"
                />
              </div>
            )}

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Note (optional)</label>
              <input
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                placeholder="e.g. Monthly payroll — John Smith"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? 'Adding…' : 'Add to Whitelist'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-600" />
        </div>
      ) : payees.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <ListChecks className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">No whitelisted payees yet. Add one above.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {payees.map((p) => (
            <div key={p.id} className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="font-medium text-gray-900 text-sm">{p.name}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  <span className="inline-block bg-gray-100 text-gray-600 rounded px-1.5 py-0.5 mr-2">
                    {PAYMENT_TYPE_LABELS[p.paymentType]}
                  </span>
                  {payeeDetail(p)}
                </p>
                {p.note && <p className="text-xs text-gray-400 mt-0.5">{p.note}</p>}
              </div>
              <button
                onClick={() => remove(p.id)}
                className="text-red-400 hover:text-red-600 p-1"
                title="Remove"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
