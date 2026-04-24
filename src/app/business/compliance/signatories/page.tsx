'use client';

import { useState, useEffect } from 'react';
import { Users, Plus, Trash2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface Signatory {
  walletUserId: string;
  name: string;
  addedAt: string;
}

export default function SignatoriesPage() {
  const [signatories, setSignatories] = useState<Signatory[]>([]);
  const [minApprovals, setMinApprovals] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ walletUserId: '', name: '' });

  async function load() {
    setLoading(true);
    const res = await fetch('/api/business/compliance/settings');
    const data = await res.json();
    setSignatories(data.signatories ?? []);
    setMinApprovals(data.minApprovalsRequired ?? 1);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function addSignatory(e: React.FormEvent) {
    e.preventDefault();
    if (!form.walletUserId.trim() || !form.name.trim()) return;
    setSaving(true);
    setError('');

    const updated = [
      ...signatories,
      { walletUserId: form.walletUserId.trim(), name: form.name.trim(), addedAt: new Date().toISOString() },
    ];
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ signatories: updated }),
    });
    const data = await res.json();
    if (res.ok) {
      setSignatories(data.signatories);
      setShowForm(false);
      setForm({ walletUserId: '', name: '' });
    } else {
      setError(data.error || 'Failed to add signatory');
    }
    setSaving(false);
  }

  async function remove(walletUserId: string) {
    if (!confirm('Remove this signatory?')) return;
    const updated = signatories.filter((s) => s.walletUserId !== walletUserId);
    const newMin = Math.min(minApprovals, 1 + updated.length);
    const res = await fetch('/api/business/compliance/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ signatories: updated, minApprovalsRequired: newMin }),
    });
    const data = await res.json();
    if (res.ok) {
      setSignatories(data.signatories);
      setMinApprovals(data.minApprovalsRequired);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/business/compliance" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Users className="h-7 w-7 text-purple-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Additional Signatories</h1>
          <p className="text-gray-500 text-sm">Wallet users who can co-approve payment batches</p>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-800">
        The primary wallet owner linked to this business account always has approval rights. Signatories below are additional approvers.
        Current threshold: <strong>{minApprovals}</strong> approval{minApprovals !== 1 ? 's' : ''} required.
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700"
        >
          <Plus className="h-4 w-4" />
          Add Signatory
        </button>
      </div>

      {showForm && (
        <form onSubmit={addSignatory} className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">Add Signatory</h2>
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Wallet Owner ID</label>
            <input
              required
              value={form.walletUserId}
              onChange={(e) => setForm((f) => ({ ...f, walletUserId: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              placeholder="Found in their personal wallet profile"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Display Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              placeholder="Jane Smith"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700 disabled:opacity-50"
            >
              {saving ? 'Adding…' : 'Add Signatory'}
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
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600" />
        </div>
      ) : signatories.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Users className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">No additional signatories yet.</p>
          <p className="text-gray-400 text-xs mt-1">Add wallet users who should co-approve payments.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {signatories.map((s) => (
            <div key={s.walletUserId} className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="font-medium text-gray-900 text-sm">{s.name}</p>
                <p className="text-xs text-gray-500 mt-0.5 font-mono">{s.walletUserId}</p>
                <p className="text-xs text-gray-400 mt-0.5">Added {new Date(s.addedAt).toLocaleDateString()}</p>
              </div>
              <button
                onClick={() => remove(s.walletUserId)}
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
