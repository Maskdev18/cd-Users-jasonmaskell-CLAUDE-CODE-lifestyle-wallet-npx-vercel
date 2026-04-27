import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { kv } from '@vercel/kv';
import type { Ticket } from '@/types/ticket';

const USE_KV = !!(process.env.KV_REST_API_URL);
const DATA_DIR = path.join(process.cwd(), 'data');

async function readTickets(): Promise<Ticket[]> {
  if (USE_KV) return (await kv.get<Ticket[]>('tickets')) ?? [];
  try {
    const p = path.join(DATA_DIR, 'tickets.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return [];
}

async function writeTickets(tickets: Ticket[]): Promise<void> {
  if (USE_KV) { await kv.set('tickets', tickets); return; }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, 'tickets.json'), JSON.stringify(tickets, null, 2));
}

export async function createTicket(
  data: Omit<Ticket, 'id' | 'claimToken' | 'ticketRef' | 'status' | 'purchasedAt'>,
): Promise<Ticket> {
  const tickets = await readTickets();
  const ticket: Ticket = {
    ...data,
    id: crypto.randomUUID(),
    claimToken: crypto.randomBytes(32).toString('hex'),
    ticketRef: `TKT-${Date.now().toString(36).toUpperCase()}`,
    status: 'unclaimed',
    purchasedAt: new Date().toISOString(),
  };
  tickets.push(ticket);
  await writeTickets(tickets);
  return ticket;
}

export async function getTicketByToken(token: string): Promise<Ticket | null> {
  return (await readTickets()).find((t) => t.claimToken === token) ?? null;
}

export async function getTicketsByBusiness(businessId: string): Promise<Ticket[]> {
  return (await readTickets())
    .filter((t) => t.businessId === businessId)
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
}

export async function getTicketsByUser(walletUserId: string): Promise<Ticket[]> {
  return (await readTickets())
    .filter((t) => t.walletUserId === walletUserId)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
}

export async function claimTicket(token: string, walletUserId: string): Promise<Ticket | null> {
  const tickets = await readTickets();
  const idx = tickets.findIndex((t) => t.claimToken === token);
  if (idx === -1) return null;
  const ticket = tickets[idx];
  if (ticket.status !== 'unclaimed') return null;
  ticket.status = 'claimed';
  ticket.walletUserId = walletUserId;
  ticket.claimedAt = new Date().toISOString();
  await writeTickets(tickets);
  return ticket;
}

export async function markTicketUsed(id: string): Promise<Ticket | null> {
  const tickets = await readTickets();
  const ticket = tickets.find((t) => t.id === id);
  if (!ticket || ticket.status !== 'claimed') return null;
  ticket.status = 'used';
  ticket.usedAt = new Date().toISOString();
  await writeTickets(tickets);
  return ticket;
}
