/**
 * POST /api/wallet/open-banking/webhook
 * Receives Salt Edge webhook events (no auth — Salt Edge calls this endpoint).
 *
 * TODO: Verify Salt Edge webhook signature in production.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getWalletUsers, saveWalletUser } from '@/lib/db/file-adapter';

interface SaltEdgeWebhookPayload {
  data?: {
    connection_id?: string;
    customer_id?: string;
    stage?: string;
  };
  meta?: {
    version?: string;
    time?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SaltEdgeWebhookPayload;
    console.log('[open-banking/webhook] received:', JSON.stringify(body));

    const connectionId = body.data?.connection_id;

    // Handle connection.success — mark connection as active in user record
    if (connectionId) {
      const users = await getWalletUsers();
      for (const user of users) {
        const bank = (user.connectedBanks ?? []).find(
          (b) => b.connectionId === connectionId,
        );
        if (bank) {
          bank.status = 'active';
          bank.lastRefreshed = new Date().toISOString();
          await saveWalletUser(user);
          break;
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    // Log but still return 200 so Salt Edge doesn't retry
    console.error('[open-banking/webhook] error:', err);
    return NextResponse.json({ received: true });
  }
}
