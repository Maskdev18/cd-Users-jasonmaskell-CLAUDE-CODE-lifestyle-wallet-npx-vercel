import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'crypto';
import { getBusinessSession } from '@/lib/business-auth';
import { getPOSApiKeys, savePOSApiKey, getPOSApiKeyById } from '@/lib/pos-db';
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
      minimumAge: k.minimumAge,
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { name, minimumAge } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

  if (minimumAge !== undefined && minimumAge !== null) {
    const age = Number(minimumAge);
    if (!Number.isInteger(age) || age < 18 || age > 25) {
      return NextResponse.json({ error: 'minimumAge must be an integer between 18 and 25' }, { status: 400 });
    }
  }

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
    minimumAge: minimumAge !== undefined && minimumAge !== null ? Number(minimumAge) : null,
  };

  await savePOSApiKey(key);

  return NextResponse.json({ key: { ...key, rawKey, keyHash: undefined } }, { status: 201 });
}

// PATCH — update terminal name or minimumAge
export async function PATCH(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { id, name, minimumAge } = await req.json();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const key = await getPOSApiKeyById(id, session.businessId);
  if (!key) return NextResponse.json({ error: 'Terminal not found' }, { status: 404 });

  if (name !== undefined) key.name = String(name).trim() || key.name;

  if ('minimumAge' in req.body || minimumAge !== undefined) {
    if (minimumAge === null) {
      key.minimumAge = null;
    } else {
      const age = Number(minimumAge);
      if (!Number.isInteger(age) || age < 18 || age > 25) {
        return NextResponse.json({ error: 'minimumAge must be an integer between 18 and 25 or null' }, { status: 400 });
      }
      key.minimumAge = age;
    }
  }

  await savePOSApiKey(key);

  return NextResponse.json({
    key: { id: key.id, name: key.name, keyPrefix: key.keyPrefix, minimumAge: key.minimumAge },
  });
}
