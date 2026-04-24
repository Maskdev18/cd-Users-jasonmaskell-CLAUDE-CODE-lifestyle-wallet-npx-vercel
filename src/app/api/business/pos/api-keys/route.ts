import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'crypto';
import { getBusinessSession } from '@/lib/business-auth';
import { getPOSApiKeys, savePOSApiKey } from '@/lib/pos-db';
import type { POSApiKey } from '@/types/pos';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const keys = await getPOSApiKeys(session.businessId);
  return NextResponse.json({
    keys: keys.map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      createdAt: k.createdAt,
      lastUsedAt: k.lastUsedAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { name } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

  const existing = await getPOSApiKeys(session.businessId);
  if (existing.length >= 10) {
    return NextResponse.json({ error: 'Maximum of 10 API keys reached' }, { status: 400 });
  }

  const rawKey = `lm_pos_${randomBytes(24).toString('hex')}`;
  const keyHash = createHash('sha256').update(rawKey).digest('hex');
  const keyPrefix = rawKey.slice(0, 14);

  const key: POSApiKey = {
    id: randomBytes(8).toString('hex'),
    businessId: session.businessId,
    name: name.trim(),
    keyHash,
    keyPrefix,
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  };

  await savePOSApiKey(key);

  return NextResponse.json({ key: { ...key, rawKey, keyHash: undefined } }, { status: 201 });
}
