import { NextRequest, NextResponse } from 'next/server';
import { getTicketListingById } from '@/lib/ticket-db';

// Public endpoint — no auth required
// GET /api/tickets/listing?id=LISTING_ID
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const listing = await getTicketListingById(id);
  if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
  if (listing.status === 'ended') return NextResponse.json({ error: 'This event has ended' }, { status: 410 });

  return NextResponse.json({ listing });
}
