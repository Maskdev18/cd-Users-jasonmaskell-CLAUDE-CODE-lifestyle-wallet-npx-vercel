import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import { getBusinessAccounts, getApprovals, getPaymentBatches } from '@/lib/business-db';
import { getAdminUsers, getAuditLog } from '@/lib/admin-db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const [businesses, approvals, batches, admins, auditLog] = await Promise.all([
    getBusinessAccounts(),
    getApprovals(),
    getPaymentBatches(),
    getAdminUsers(),
    getAuditLog(),
  ]);

  const pendingApprovals = approvals.filter((a) => a.status === 'pending').length;
  const totalBatchVolume = batches
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + (b.totalAmount ?? 0), 0);

  // Affiliate stats — count profiles from the data file directly (best-effort)
  let affiliateCount = 0;
  const pendingCommissions = 0;
  try {
    const fs = await import('fs');
    const path = await import('path');
    const dataDir = process.env.VERCEL ? '/tmp/lm-data' : path.join(process.cwd(), 'data');
    const file = path.join(dataDir, 'affiliate-profiles.json');
    if (fs.existsSync(file)) {
      const profiles = JSON.parse(fs.readFileSync(file, 'utf-8'));
      affiliateCount = Array.isArray(profiles) ? profiles.length : 0;
    }
  } catch {}

  // Audit: last 5 entries for activity feed
  const recentActivity = auditLog.slice(0, 5).map((e) => ({
    action: e.action,
    adminEmail: e.adminEmail,
    detail: e.detail,
    ts: e.ts,
  }));

  return NextResponse.json({
    businessAccounts: businesses.length,
    pendingApprovals,
    completedBatches: batches.filter((b) => b.status === 'completed').length,
    totalBatchVolume,
    affiliateCount,
    pendingCommissions,
    adminUsers: admins.filter((a) => a.active).length,
    recentActivity,
  });
}
