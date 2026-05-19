import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById } from '@/lib/business-db';
import { createTicket, getTicketsByBusiness } from '@/lib/ticket-db';
import { sendTicketClaimEmail } from '@/lib/email';
import type { CreateTicketRequest } from '@/types/ticket';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const tickets = await getTicketsByBusiness(session.businessId);
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Business not found' }, { status: 404 });

  let body: CreateTicketRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { eventName, eventDate, eventVenue, description, price, currency, customerEmail } = body;

  if (!eventName?.trim()) return NextResponse.json({ error: 'Event name is required' }, { status: 400 });
  if (!eventDate) return NextResponse.json({ error: 'Event date is required' }, { status: 400 });
  if (!price || price <= 0) return NextResponse.json({ error: 'Price must be greater than zero' }, { status: 400 });
  if (!currency) return NextResponse.json({ error: 'Currency is required' }, { status: 400 });
  if (!customerEmail?.includes('@')) return NextResponse.json({ error: 'Valid customer email is required' }, { status: 400 });

  const ticket = await createTicket({
    businessId: session.businessId,
    businessName: account.businessName,
    eventName: eventName.trim(),
    eventDate,
    eventVenue: eventVenue?.trim() ?? '',
    description: description?.trim() ?? '',
    price,
    currency,
    customerEmail: customerEmail.toLowerCase().trim(),
  });

  const claimUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/tickets/claim?token=${ticket.claimToken}`;

  try {
    await sendTicketClaimEmail(ticket.customerEmail, {
      firstName: ticket.customerEmail.split('@')[0], // best-effort first name
      eventName: ticket.eventName,
      claimUrl,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
  } catch (emailErr) {
    console.error('[tickets] sendTicketClaimEmail failed:', emailErr);
  }

  return NextResponse.json({ ticket, claimUrl }, { status: 201 });
}
