import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById } from '@/lib/business-db';
import { createTicketListing, getTicketListingsByBusiness } from '@/lib/ticket-db';
import type { CreateTicketListingRequest } from '@/types/ticket';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const listings = await getTicketListingsByBusiness(session.businessId);
  return NextResponse.json({ listings });
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Business not found' }, { status: 404 });

  let body: CreateTicketListingRequest;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { eventName, eventDate, eventVenue, description, price, currency, maxTickets } = body;

  if (!eventName?.trim()) return NextResponse.json({ error: 'Event name is required' }, { status: 400 });
  if (!eventDate) return NextResponse.json({ error: 'Event date is required' }, { status: 400 });
  if (!price || price <= 0) return NextResponse.json({ error: 'Price must be greater than zero' }, { status: 400 });
  if (!currency) return NextResponse.json({ error: 'Currency is required' }, { status: 400 });

  const listing = await createTicketListing({
    businessId: session.businessId,
    businessName: account.businessName,
    eventName: eventName.trim(),
    eventDate,
    eventVenue: eventVenue?.trim() ?? '',
    description: description?.trim() ?? '',
    price,
    currency,
    maxTickets: maxTickets ?? null,
  });

  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money';
  const publicUrl = `${base}/tickets/buy?id=${listing.id}`;

  return NextResponse.json({ listing, publicUrl }, { status: 201 });
}
