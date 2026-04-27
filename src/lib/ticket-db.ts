import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Ticket } from '@/types/ticket';

const DATA_DIR = process.env.VERCEL
  ? '/tmp/lm-data'
  : path.join(process.cwd(), 'data');

function read(): Ticket[] {
  try {
    const p = path.join(DATA_DIR, 'tickets.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return [];
}

function write(tickets: Ticket[]) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, 'tickets.json'), JSON.stringify(tickets, null, 2));
}

export function createTicket(
  data: Omit<Ticket, 'id' | 'claimToken' | 'ticketRef' | 'status' | 'purchasedAt'>,
): Ticket {
  const tickets = read();
  const ticket: Ticket = {
    ...data,
    id: crypto.randomUUID(),
    claimToken: crypto.randomBytes(32).toString('hex'),
    ticketRef: `TKT-${Date.now().toString(36).toUpperCase()}`,
    status: 'unclaimed',
    purchasedAt: new Date().toISOString(),
  };
  tickets.push(ticket);
  write(tickets);
  return ticket;
}

export function getTicketByToken(token: string): Ticket | null {
  return read().find((t) => t.claimToken === token) ?? null;
}

export function getTicketsByBusiness(businessId: string): Ticket[] {
  return read()
    .filter((t) => t.businessId === businessId)
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
}

export function getTicketsByUser(walletUserId: string): Ticket[] {
  return read()
    .filter((t) => t.walletUserId === walletUserId)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
}

export function claimTicket(token: string, walletUserId: string): Ticket | null {
  const tickets = read();
  const idx = tickets.findIndex((t) => t.claimToken === token);
  if (idx === -1) return null;
  const ticket = tickets[idx];
  if (ticket.status !== 'unclaimed') return null;
  ticket.status = 'claimed';
  ticket.walletUserId = walletUserId;
  ticket.claimedAt = new Date().toISOString();
  write(tickets);
  return ticket;
}

export function markTicketUsed(id: string): Ticket | null {
  const tickets = read();
  const ticket = tickets.find((t) => t.id === id);
  if (!ticket || ticket.status !== 'claimed') return null;
  ticket.status = 'used';
  ticket.usedAt = new Date().toISOString();
  write(tickets);
  return ticket;
}
