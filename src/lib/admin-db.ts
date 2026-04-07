/**
 * Admin user persistence — file-based JSON (dev) / Upstash Redis (prod).
 * Follows the same pattern as business-db.ts.
 */

import fs from 'fs';
import path from 'path';
import type { AdminUser, AdminAuditEntry } from '@/types/admin';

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

// ─── Admin Users ──────────────────────────────────────────────────────────────

export async function getAdminUsers(): Promise<AdminUser[]> {
  return read<AdminUser[]>('admin-users.json', []);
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
  if (idx >= 0) {
    users[idx] = user;
  } else {
    users.push(user);
  }
  write('admin-users.json', users);
}

export async function adminUsersExist(): Promise<boolean> {
  return (await getAdminUsers()).length > 0;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export async function getAuditLog(): Promise<AdminAuditEntry[]> {
  return read<AdminAuditEntry[]>('admin-audit.json', []);
}

export async function appendAuditEntry(entry: AdminAuditEntry): Promise<void> {
  const log = await getAuditLog();
  log.unshift(entry); // newest first
  // Keep last 10,000 entries
  write('admin-audit.json', log.slice(0, 10_000));
}
