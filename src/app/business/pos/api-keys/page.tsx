'use client';

import { useState, useEffect } from 'react';
import { ArrowLeft, Key, Plus, Trash2, Copy, CheckCircle2, Eye, EyeOff, AlertTriangle, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface APIKey {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  minimumAge: number | null;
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

const AGE_OPTIONS = [null, 18, 19, 20, 21, 22, 23, 24, 25] as const;

export default function APIKeysPage() {
  const [keys, setKeys]             = useState<APIKey[]>([]);
  const [loading, setLoading]       = useState(true);
  const [creating, setCreating]     = useState(false);
  const [newName, setNewName]       = useState('');
  const [newMinAge, setNewMinAge]   = useState<number | null>(null);
  const [showForm, setShowForm]     = useState(false);
  const [newKey, setNewKey]         = useState<NewKey | null>(null);
  const [showRawKey, setShowRawKey] = useState(false);
  const [revoking, setRevoking]     = useState<string | null>(null);
  const [editingAge, setEditingAge] = useState<string | null>(null);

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
        body: JSON.stringify({ name: newName.trim(), minimumAge: newMinAge }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      setNewKey(d.key);
      setShowForm(false);
      setNewName('');
      setNewMinAge(null);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create key');
    } finally {
      setCreating(false);
    }
  }

  async function updateMinAge(id: string, age: number | null) {
    try {
      const r = await fetch('/api/business/pos/api-keys', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, minimumAge: age }),
      });
      if (!r.ok) throw new Error('Failed');
      setKeys((prev) => prev.map((k) => k.id === id ? { ...k, minimumAge: age } : k));
      toast.success(age === null ? 'Age gate removed' : `Age gate set to ${age}+`);
    } catch {
      toast.error('Failed to update age gate');
    } finally {
      setEditingAge(null);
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
            <h1 className="text-lg font-bold text-slate-900">POS Terminals</h1>
            <p className="text-xs text-slate-500">API keys and per-terminal age gates</p>
          </div>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-colors"
        >
          <Plus size={15} />
          New Terminal
        </button>
      </div>

      {/* New key revealed */}
      {newKey && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-900">Terminal created — save the API key now</p>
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
          <button onClick={() => setNewKey(null)} className="text-xs text-green-700 underline">
            I&apos;ve saved it — dismiss
          </button>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-900">New Terminal / API Key</p>
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">Terminal name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createKey()}
              placeholder="e.g. Main Till, Gate 1, VIP Bar"
              maxLength={40}
              autoFocus
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 block">
              Minimum age gate <span className="text-slate-400 font-normal">(optional — overrides account setting)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {AGE_OPTIONS.map((age) => (
                <button
                  key={String(age)}
                  type="button"
                  onClick={() => setNewMinAge(age)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    newMinAge === age
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-400'
                  }`}
                >
                  {age === null ? 'Inherit' : `${age}+`}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setShowForm(false); setNewName(''); setNewMinAge(null); }}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={createKey}
              disabled={creating || !newName.trim()}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50"
            >
              {creating ? 'Creating…' : 'Create Terminal'}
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
            <p className="text-sm text-slate-500">No terminals yet</p>
            <p className="text-xs text-slate-400">Create a terminal to connect your POS software</p>
          </div>
        ) : (
          keys.map((k) => (
            <div key={k.id} className="p-4 space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Key size={14} className="text-slate-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">{k.name}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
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

              {/* Age gate row */}
              <div className="flex items-center gap-2 ml-11">
                <ShieldCheck size={12} className={k.minimumAge !== null ? 'text-indigo-500' : 'text-slate-300'} />
                {editingAge === k.id ? (
                  <div className="flex flex-wrap gap-1">
                    {AGE_OPTIONS.map((age) => (
                      <button
                        key={String(age)}
                        onClick={() => updateMinAge(k.id, age)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors ${
                          k.minimumAge === age
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-400'
                        }`}
                      >
                        {age === null ? 'Inherit' : `${age}+`}
                      </button>
                    ))}
                    <button
                      onClick={() => setEditingAge(null)}
                      className="px-2 py-0.5 rounded text-[11px] text-slate-400 border border-slate-200 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingAge(k.id)}
                    className="text-[11px] text-slate-500 hover:text-indigo-600 transition-colors"
                  >
                    {k.minimumAge !== null
                      ? `Age gate: ${k.minimumAge}+ (click to change)`
                      : 'No age gate (click to set)'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Integration guide */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Integration</p>
        <div className="space-y-2 text-xs text-slate-600">
          <p>Send <code className="bg-slate-200 px-1 rounded">Authorization: Bearer YOUR_KEY</code> with each request.</p>
          <p className="font-medium text-slate-700">Create a charge (with optional terminal age gate):</p>
          <pre className="bg-slate-900 text-green-400 rounded-xl p-3 text-[11px] overflow-x-auto leading-relaxed">{`POST /api/business/pos/charge
{
  "customerWalletId": "wallet_user_id",
  "amount": 1999,        // pence / cents
  "currency": "GBP",
  "reference": "ORDER-001",
  "terminalId": "your-api-key-id"  // optional, for per-terminal age gate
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
