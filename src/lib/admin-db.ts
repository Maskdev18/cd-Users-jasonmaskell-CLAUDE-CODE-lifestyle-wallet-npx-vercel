import fs from 'fs';
import path from 'path';
import { Redis } from '@upstash/redis';
import type { AdminUser, AdminAuditEntry } from '@/types/admin';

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
  if (USE_REDIS) {
    const kv = getRedis();
    return (await kv.get<T[]>(`lm:admin:${key}`)) ?? [];
  }
  try {
    const p = path.join(DATA_DIR, `${key}.json`);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return [];
}

async function writeCol<T>(key: string, data: T[]): Promise<void> {
  if (USE_REDIS) {
    const kv = getRedis();
    await kv.set(`lm:admin:${key}`, data);
    return;
  }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, `${key}.json`), JSON.stringify(data, null, 2));
}

// ─── Admin Users ──────────────────────────────────────────────────────────────

export async function getAdminUsers(): Promise<AdminUser[]> {
  return readCol<AdminUser>('admin-users');
}

export async function getAdminById(id: string): Promise<AdminUser | undefined> {
  return (await getAdminUsers()).find((u) => u.id === id);
}

export async function getAdminByEmail(email: string): Promise<AdminUser | undefined> {
  return (await getAdminUsers()).find((u) => u.email === email.toLowerCase());
}

export async function saveAdminUser(user: AdminUser): Promise<void> {
  const users = await getAdminUsers();
  const idx = users.findIndex((u) => u.id === user.id);
  if (idx >= 0) users[idx] = user; else users.push(user);
  await writeCol('admin-users', users);
}

export async function adminUsersExist(): Promise<boolean> {
  return (await getAdminUsers()).length > 0;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export async function getAuditLog(): Promise<AdminAuditEntry[]> {
  return readCol<AdminAuditEntry>('admin-audit');
}

export async function appendAuditEntry(entry: AdminAuditEntry): Promise<void> {
  const log = await getAuditLog();
  log.unshift(entry);
  await writeCol('admin-audit', log.slice(0, 10_000));
}
