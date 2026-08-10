'use client';

import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Search,
  Check,
  X,
  Ban,
  UploadCloud,
  ExternalLink,
  Mail,
  Users,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import type { CreatorProspect, ProspectStatus, OutreachPlatform } from '@/types/outreach';

const STATUS_TABS: { key: ProspectStatus; label: string }[] = [
  { key: 'pending_review', label: 'Pending Review' },
  { key: 'approved', label: 'Approved' },
  { key: 'synced', label: 'Synced' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'suppressed', label: 'Suppressed' },
];

function scoreColour(score: number): string {
  if (score >= 70) return 'bg-emerald-500/20 text-emerald-400';
  if (score >= 50) return 'bg-amber-500/20 text-amber-400';
  return 'bg-slate-500/20 text-slate-400';
}

export default function OutreachPage() {
  const [tab, setTab] = useState<ProspectStatus>('pending_review');
  const [prospects, setProspects] = useState<CreatorProspect[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Discovery form
  const [platform, setPlatform] = useState<OutreachPlatform>('instagram');
  const [terms, setTerms] = useState('');
  const [limitPerTerm, setLimitPerTerm] = useState(50);
  const [minScore, setMinScore] = useState(40);
  const [discovering, setDiscovering] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/outreach/prospects?status=${tab}`);
      if (!res.ok) throw new Error('Failed to load prospects');
      const data = await res.json();
      setProspects(data.prospects || []);
      setCounts(data.counts || {});
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  async function runDiscovery(e: React.FormEvent) {
    e.preventDefault();
    const termList = terms.split(',').map((t) => t.trim()).filter(Boolean);
    if (termList.length === 0) {
      toast.error('Enter at least one hashtag or keyword');
      return;
    }
    setDiscovering(true);
    try {
      const res = await fetch('/api/admin/outreach/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, terms: termList, limitPerTerm, minScore }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Discovery failed');
      toast.success(
        `Scanned ${data.scanned} · stored ${data.stored} new · ${data.duplicates} dupes · ${data.suppressed} suppressed`,
      );
      if (data.errors?.length) toast.error(data.errors[0]);
      setTab('pending_review');
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Discovery failed');
    } finally {
      setDiscovering(false);
    }
  }

  async function review(id: string, action: 'approve' | 'reject' | 'suppress') {
    let reason: string | undefined;
    if (action !== 'approve') {
      reason = window.prompt(`Reason for ${action}? (optional)`) || undefined;
    }
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/outreach/prospects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, reason }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Action failed');
      }
      toast.success(`Prospect ${action}d`);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  async function syncApproved() {
    setSyncing(true);
    try {
      const res = await fetch('/api/admin/outreach/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      toast.success(
        `Synced ${data.synced} to HubSpot · ${data.skippedNoContact} no-contact · ${data.skippedSuppressed} suppressed`,
      );
      if (data.errors?.length) toast.error(data.errors[0]);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-white">Creator Outreach</h1>
          <p className="text-slate-400 text-sm mt-1">
            Discover adult-sector creators from public profiles, review, and sync approved
            prospects to HubSpot for compliant B2B outreach.
          </p>
        </div>
        {tab === 'approved' && (
          <button
            onClick={syncApproved}
            disabled={syncing}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-900 font-semibold text-sm px-4 py-2.5 rounded-lg transition"
          >
            {syncing ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
            Sync approved → HubSpot
          </button>
        )}
      </div>

      {/* Compliance banner */}
      <div className="flex gap-3 bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 mb-6">
        <ShieldAlert size={18} className="text-blue-400 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-200/90 leading-relaxed">
          <strong>Compliance gate:</strong> discovery only builds a review queue — nobody is
          contacted here. Prospects are creators treated as businesses (legitimate-interest B2B,
          documented in <code>docs/outreach/LIA.md</code>). Only approved prospects with a public
          business contact are synced; opt-outs go on the suppression list and are never contacted
          again. Fans are never scraped — they join only via a creator&apos;s referral link.
        </p>
      </div>

      {/* Discovery form */}
      <form
        onSubmit={runDiscovery}
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 grid gap-4 md:grid-cols-[140px_1fr_110px_110px_auto] md:items-end"
      >
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Platform</label>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as OutreachPlatform)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          >
            <option value="instagram">Instagram</option>
            <option value="x">X (Twitter)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">
            Hashtags / keywords (comma-separated)
          </label>
          <input
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
            placeholder="contentcreator, onlyfansgirl, creatorcoach"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-600"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Per term</label>
          <input
            type="number"
            min={1}
            max={200}
            value={limitPerTerm}
            onChange={(e) => setLimitPerTerm(Number(e.target.value))}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Min score</label>
          <input
            type="number"
            min={0}
            max={100}
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          type="submit"
          disabled={discovering}
          className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white font-medium text-sm px-4 py-2.5 rounded-lg transition h-[38px]"
        >
          {discovering ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
          Discover
        </button>
      </form>

      {/* Status tabs */}
      <div className="flex gap-1 border-b border-slate-800 mb-4 overflow-x-auto">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition ${
              tab === t.key
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
            <span className="ml-2 text-xs text-slate-500">{counts[t.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {/* Prospect list */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : prospects.length === 0 ? (
        <div className="text-center py-16 text-slate-500 text-sm">
          No prospects in “{STATUS_TABS.find((t) => t.key === tab)?.label}”.
        </div>
      ) : (
        <div className="space-y-3">
          {prospects.map((p) => (
            <div
              key={p.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex gap-4 items-start"
            >
              <div className={`px-2.5 py-1 rounded-lg text-sm font-bold shrink-0 ${scoreColour(p.score)}`}>
                {p.score}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={p.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-white font-semibold text-sm hover:text-amber-400 flex items-center gap-1"
                  >
                    @{p.handle}
                    <ExternalLink size={12} />
                  </a>
                  <span className="text-xs text-slate-500 uppercase">{p.platform}</span>
                  {p.displayName && (
                    <span className="text-slate-400 text-sm">· {p.displayName}</span>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 flex-wrap">
                  {p.followerCount !== undefined && (
                    <span className="flex items-center gap-1">
                      <Users size={12} /> {p.followerCount.toLocaleString()}
                    </span>
                  )}
                  {p.businessEmail ? (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Mail size={12} /> {p.businessEmail}
                    </span>
                  ) : p.hasBusinessContact ? (
                    <span className="text-amber-400">Public link only</span>
                  ) : (
                    <span className="text-slate-600">No public contact</span>
                  )}
                  {p.sourceTerm && <span className="text-slate-600">#{p.sourceTerm}</span>}
                </div>

                {p.bio && (
                  <p className="text-slate-400 text-xs mt-2 line-clamp-2">{p.bio}</p>
                )}

                {p.hubspotContactId && (
                  <p className="text-xs text-emerald-400/80 mt-2">
                    Synced to HubSpot ({p.hubspotContactId})
                  </p>
                )}
                {p.rejectionReason && (
                  <p className="text-xs text-slate-500 mt-2">Note: {p.rejectionReason}</p>
                )}
              </div>

              {/* Actions */}
              {p.status === 'pending_review' && (
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => review(p.id, 'approve')}
                    disabled={busyId === p.id}
                    title="Approve"
                    className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    onClick={() => review(p.id, 'reject')}
                    disabled={busyId === p.id}
                    title="Reject"
                    className="p-2 rounded-lg bg-slate-700/50 text-slate-300 hover:bg-slate-700 disabled:opacity-50"
                  >
                    <X size={16} />
                  </button>
                  <button
                    onClick={() => review(p.id, 'suppress')}
                    disabled={busyId === p.id}
                    title="Suppress (do not contact)"
                    className="p-2 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 disabled:opacity-50"
                  >
                    <Ban size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
