import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getTicketListingById, createTicket, incrementListingSold } from '@/lib/ticket-db';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// POST /api/tickets/purchase
// Body: { listingId: string }
// Requires wallet_session cookie
export async function POST(req: NextRequest) {
  try {
    const sessionToken = req.cookies.get('wallet_session')?.value;
    if (!sessionToken) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(sessionToken, JWT_SECRET);
    const walletUserId = payload.walletId as string;
    const email = (payload.email as string) ?? '';

    const { listingId } = await req.json();
    if (!listingId) return NextResponse.json({ error: 'listingId required' }, { status: 400 });

    const listing = await getTicketListingById(listingId);
    if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    if (listing.status !== 'active') {
      return NextResponse.json({ error: listing.status === 'sold_out' ? 'Sold out' : 'Tickets unavailable' }, { status: 409 });
    }

    // Create a ticket instance in the buyer's wallet
    const ticket = await createTicket({
      businessId: listing.businessId,
      businessName: listing.businessName,
      eventName: listing.eventName,
      eventDate: listing.eventDate,
      eventVenue: listing.eventVenue,
      description: listing.description,
      price: listing.price,
      currency: listing.currency,
      customerEmail: email,
      walletUserId,
    });

    // Mark the ticket as claimed immediately (purchased = owned)
    ticket.status = 'claimed';
    ticket.claimedAt = new Date().toISOString();

    // Increment sold count (and auto-close if sold out)
    await incrementListingSold(listingId);

    const { claimToken: _ct, ...safe } = ticket;
    return NextResponse.json({ ticket: safe }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Purchase failed' }, { status: 500 });
  }
}
