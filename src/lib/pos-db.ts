import fs from 'fs';
import path from 'path';
import { Redis } from '@upstash/redis';
import type { POSApiKey, POSCharge, AgeGateAttempt } from '@/types/pos';

const USE_REDIS = !!(process.env.UPSTASH_REDIS_REST_URL);
const DATA_DIR = path.join(process.cwd(), 'data');

let _redis: Redis | null = null;
function getRedis(): Redis {
  if (!_redis) _redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  return _redis;
}

async function readCol<T>(key: string): Promise<T[]> {
  if (USE_REDIS) return (await getRedis().get<T[]>(`lm:pos:${key}`)) ?? [];
  try {
    const p = path.join(DATA_DIR, `${key}.json`);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return [];
}

async function writeCol<T>(key: string, data: T[]): Promise<void> {
  if (USE_REDIS) { await getRedis().set(`lm:pos:${key}`, data); return; }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, `${key}.json`), JSON.stringify(data, null, 2));
}

// ─── API Keys ─────────────────────────────────────────────────────────────────

export async function getPOSApiKeys(businessId: string): Promise<POSApiKey[]> {
  return (await readCol<POSApiKey>('pos-api-keys')).filter((k) => k.businessId === businessId && !k.revokedAt);
}

export async function getPOSApiKeyByHash(keyHash: string): Promise<POSApiKey | undefined> {
  return (await readCol<POSApiKey>('pos-api-keys')).find((k) => k.keyHash === keyHash && !k.revokedAt);
}

export async function savePOSApiKey(key: POSApiKey): Promise<void> {
  const all = await readCol<POSApiKey>('pos-api-keys');
  const idx = all.findIndex((k) => k.id === key.id);
  if (idx >= 0) all[idx] = key; else all.push(key);
  await writeCol('pos-api-keys', all);
}

export async function revokePOSApiKey(id: string, businessId: string): Promise<boolean> {
  const all = await readCol<POSApiKey>('pos-api-keys');
  const key = all.find((k) => k.id === id && k.businessId === businessId);
  if (!key) return false;
  key.revokedAt = new Date().toISOString();
  await writeCol('pos-api-keys', all);
  return true;
}

// ─── Charges ──────────────────────────────────────────────────────────────────

export async function getPOSCharges(businessId: string): Promise<POSCharge[]> {
  return (await readCol<POSCharge>('pos-charges')).filter((c) => c.businessId === businessId);
}

export async function getPOSChargeById(id: string): Promise<POSCharge | undefined> {
  return (await readCol<POSCharge>('pos-charges')).find((c) => c.id === id);
}

export async function getPOSChargesByCustomer(customerWalletId: string): Promise<POSCharge[]> {
  return (await readCol<POSCharge>('pos-charges')).filter((c) => c.customerWalletId === customerWalletId);
}

export async function savePOSCharge(charge: POSCharge): Promise<void> {
  const all = await readCol<POSCharge>('pos-charges');
  const idx = all.findIndex((c) => c.id === charge.id);
  if (idx >= 0) all[idx] = charge; else all.push(charge);
  await writeCol('pos-charges', all);
}

// ─── Age Gate Log ─────────────────────────────────────────────────────────────

export async function saveAgeGateAttempt(attempt: AgeGateAttempt): Promise<void> {
  const all = await readCol<AgeGateAttempt>('age-gate-log');
  all.push(attempt);
  await writeCol('age-gate-log', all);
}

export async function getAgeGateAttempts(businessId: string): Promise<AgeGateAttempt[]> {
  return (await readCol<AgeGateAttempt>('age-gate-log'))
    .filter((a) => a.businessId === businessId)
    .sort((a, b) => new Date(b.attemptedAt).getTime() - new Date(a.attemptedAt).getTime());
}

export async function getPOSApiKeyById(id: string, businessId: string): Promise<POSApiKey | undefined> {
  return (await readCol<POSApiKey>('pos-api-keys')).find(
    (k) => k.id === id && k.businessId === businessId && !k.revokedAt,
  );
}
