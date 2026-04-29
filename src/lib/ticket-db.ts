import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Redis } from '@upstash/redis';
import type { Ticket, TicketListing } from '@/types/ticket';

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

async function readTickets(): Promise<Ticket[]> {
  if (USE_REDIS) return (await getRedis().get<Ticket[]>('lm:tickets')) ?? [];
  try {
    const p = path.join(DATA_DIR, 'tickets.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return [];
}

async function writeTickets(tickets: Ticket[]): Promise<void> {
  if (USE_REDIS) { await getRedis().set('lm:tickets', tickets); return; }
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

// ─── Ticket Listings ──────────────────────────────────────────────────────────

async function readListings(): Promise<TicketListing[]> {
  if (USE_REDIS) return (await getRedis().get<TicketListing[]>('lm:ticket-listings')) ?? [];
  try {
    const p = path.join(DATA_DIR, 'ticket-listings.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return [];
}

async function writeListings(listings: TicketListing[]): Promise<void> {
  if (USE_REDIS) { await getRedis().set('lm:ticket-listings', listings); return; }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, 'ticket-listings.json'), JSON.stringify(listings, null, 2));
}

export async function createTicketListing(
  data: Omit<TicketListing, 'id' | 'ticketsSold' | 'status' | 'createdAt'>,
): Promise<TicketListing> {
  const listings = await readListings();
  const listing: TicketListing = {
    ...data,
    id: crypto.randomUUID(),
    ticketsSold: 0,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  listings.push(listing);
  await writeListings(listings);
  return listing;
}

export async function getTicketListingById(id: string): Promise<TicketListing | null> {
  return (await readListings()).find((l) => l.id === id) ?? null;
}

export async function getTicketListingsByBusiness(businessId: string): Promise<TicketListing[]> {
  return (await readListings())
    .filter((l) => l.businessId === businessId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function incrementListingSold(listingId: string): Promise<void> {
  const listings = await readListings();
  const listing = listings.find((l) => l.id === listingId);
  if (!listing) return;
  listing.ticketsSold += 1;
  if (listing.maxTickets !== null && listing.ticketsSold >= listing.maxTickets) {
    listing.status = 'sold_out' as TicketListing['status'];
  }
  await writeListings(listings);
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
