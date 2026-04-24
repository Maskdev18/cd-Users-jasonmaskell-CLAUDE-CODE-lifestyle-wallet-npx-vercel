'use client';

import { useState, useEffect } from 'react';
import { ArrowLeft, Key, Plus, Trash2, Copy, CheckCircle2, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface APIKey {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

interface NewKey extends APIKey {
  rawKey: string;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function APIKeysPage() {
  const [keys, setKeys] = useState<APIKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [newKey, setNewKey] = useState<NewKey | null>(null);
  const [showRawKey, setShowRawKey] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  async function load() {
    try {
      const r = await fetch('/api/business/pos/api-keys');
      const d = await r.json();
      setKeys(d.keys || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function createKey() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const r = await fetch('/api/business/pos/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      setNewKey(d.key);
      setShowForm(false);
      setNewName('');
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create key');
    } finally {
      setCreating(false);
    }
  }

  async function revokeKey(id: string) {
    if (!confirm('Revoke this API key? Any POS system using it will stop working.')) return;
    setRevoking(id);
    try {
      const r = await fetch(`/api/business/pos/api-keys/${id}`, { method: 'DELETE' });
      if (!r.ok) throw new Error('Failed');
      toast.success('API key revoked');
      load();
    } catch {
      toast.error('Failed to revoke key');
    } finally {
      setRevoking(null);
    }
  }

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    toast.success('Copied!');
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/business/pos" className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
            <ArrowLeft size={18} className="text-slate-600" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900">POS API Keys</h1>
            <p className="text-xs text-slate-500">Connect your EPOS or till software</p>
          </div>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-colors"
        >
          <Plus size={15} />
          New Key
        </button>
      </div>

      {/* New key revealed */}
      {newKey && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-900">API key created — save it now</p>
              <p className="text-xs text-green-700 mt-0.5">
                This is the only time you&apos;ll see the full key. Store it securely — it won&apos;t be shown again.
              </p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-green-200 p-3 flex items-center gap-2">
            <code className="flex-1 text-xs text-slate-700 break-all font-mono">
              {showRawKey ? newKey.rawKey : newKey.rawKey.slice(0, 14) + '•'.repeat(Math.max(0, newKey.rawKey.length - 14))}
            </code>
            <button onClick={() => setShowRawKey((s) => !s)} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
              {showRawKey ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
            <button onClick={() => copy(newKey.rawKey)} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
              <Copy size={14} />
            </button>
          </div>
          <button
            onClick={() => setNewKey(null)}
            className="text-xs text-green-700 underline"
          >
            I&apos;ve saved it — dismiss
          </button>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-900">New API Key</p>
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Key name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createKey()}
              placeholder="e.g. Main Till, Tablet 1"
              maxLength={40}
              autoFocus
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setShowForm(false); setNewName(''); }}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={createKey}
              disabled={creating || !newName.trim()}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50"
            >
              {creating ? 'Creating…' : 'Create Key'}
            </button>
          </div>
        </div>
      )}

      {/* Keys list */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Key size={24} className="text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">No API keys yet</p>
            <p className="text-xs text-slate-400">Create a key to connect your POS software</p>
          </div>
        ) : (
          keys.map((k) => (
            <div key={k.id} className="flex items-center gap-3 p-4">
              <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Key size={14} className="text-slate-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900">{k.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <code className="text-[11px] text-slate-500 font-mono">{k.keyPrefix}•••</code>
                  <span className="text-slate-300">·</span>
                  <span className="text-[11px] text-slate-400">Created {timeAgo(k.createdAt)}</span>
                  {k.lastUsedAt && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-[11px] text-slate-400">Used {timeAgo(k.lastUsedAt)}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={() => revokeKey(k.id)}
                disabled={revoking === k.id}
                className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Integration guide */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Integration</p>
        <div className="space-y-2 text-xs text-slate-600">
          <p>Send <code className="bg-slate-200 px-1 rounded">Authorization: Bearer YOUR_KEY</code> with each request.</p>
          <p className="font-medium text-slate-700">Create a charge:</p>
          <pre className="bg-slate-900 text-green-400 rounded-xl p-3 text-[11px] overflow-x-auto leading-relaxed">{`POST /api/business/pos/charge
{
  "customerWalletId": "wallet_user_id",
  "amount": 1999,        // pence / cents
  "currency": "GBP",
  "reference": "ORDER-001"
}`}</pre>
          <p className="font-medium text-slate-700">Poll for completion:</p>
          <pre className="bg-slate-900 text-green-400 rounded-xl p-3 text-[11px] overflow-x-auto">{`GET /api/business/pos/charge/{id}`}</pre>
        </div>
      </div>

      {/* Warning */}
      <div className="flex gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
        <AlertTriangle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-amber-800">
          Keep API keys secret. Anyone with a key can create payment requests on your behalf. Revoke unused keys immediately.
        </p>
      </div>
    </div>
  );
}
