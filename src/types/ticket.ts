export interface Ticket {
  id: string;
  businessId: string;
  businessName: string;
  eventName: string;
  eventDate: string;         // ISO date string
  eventVenue: string;
  description: string;
  price: number;             // minor units (pence)
  currency: string;
  purchasedAt: string;
  customerEmail: string;
  walletUserId?: string;     // set once claimed
  claimToken: string;        // secret used in email link
  status: 'unclaimed' | 'claimed' | 'used' | 'expired';
  claimedAt?: string;
  usedAt?: string;
  ticketRef: string;         // human-readable e.g. TKT-ABC123
}

export interface CreateTicketRequest {
  eventName: string;
  eventDate: string;
  eventVenue?: string;
  description?: string;
  price: number;
  currency: string;
  customerEmail: string;
}
