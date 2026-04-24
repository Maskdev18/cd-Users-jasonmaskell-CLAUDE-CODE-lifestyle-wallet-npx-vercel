import fs from 'fs';
import path from 'path';
import type { POSApiKey, POSCharge } from '@/types/pos';

const DATA_DIR = process.env.VERCEL
  ? '/tmp/lm-data'
  : path.join(process.cwd(), 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function read<T>(file: string, fallback: T): T {
  try {
    const p = path.join(DATA_DIR, file);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return fallback;
}

function write<T>(file: string, data: T) {
  ensureDir();
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

// ─── API Keys ─────────────────────────────────────────────────────────────────

export async function getPOSApiKeys(businessId: string): Promise<POSApiKey[]> {
  const all = read<POSApiKey[]>('pos-api-keys.json', []);
  return all.filter((k) => k.businessId === businessId && !k.revokedAt);
}

export async function getPOSApiKeyByHash(keyHash: string): Promise<POSApiKey | undefined> {
  const all = read<POSApiKey[]>('pos-api-keys.json', []);
  return all.find((k) => k.keyHash === keyHash && !k.revokedAt);
}

export async function savePOSApiKey(key: POSApiKey): Promise<void> {
  const all = read<POSApiKey[]>('pos-api-keys.json', []);
  const idx = all.findIndex((k) => k.id === key.id);
  if (idx >= 0) all[idx] = key;
  else all.push(key);
  write('pos-api-keys.json', all);
}

export async function revokePOSApiKey(id: string, businessId: string): Promise<boolean> {
  const all = read<POSApiKey[]>('pos-api-keys.json', []);
  const key = all.find((k) => k.id === id && k.businessId === businessId);
  if (!key) return false;
  key.revokedAt = new Date().toISOString();
  write('pos-api-keys.json', all);
  return true;
}

// ─── Charges ──────────────────────────────────────────────────────────────────

export async function getPOSCharges(businessId: string): Promise<POSCharge[]> {
  const all = read<POSCharge[]>('pos-charges.json', []);
  return all.filter((c) => c.businessId === businessId);
}

export async function getPOSChargeById(id: string): Promise<POSCharge | undefined> {
  return read<POSCharge[]>('pos-charges.json', []).find((c) => c.id === id);
}

export async function getPOSChargesByCustomer(customerWalletId: string): Promise<POSCharge[]> {
  return read<POSCharge[]>('pos-charges.json', []).filter(
    (c) => c.customerWalletId === customerWalletId,
  );
}

export async function savePOSCharge(charge: POSCharge): Promise<void> {
  const all = read<POSCharge[]>('pos-charges.json', []);
  const idx = all.findIndex((c) => c.id === charge.id);
  if (idx >= 0) all[idx] = charge;
  else all.push(charge);
  write('pos-charges.json', all);
}
