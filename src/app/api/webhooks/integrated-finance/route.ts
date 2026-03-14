/**
 * POST /api/webhooks/integrated-finance
 *
 * Integrated Finance sends webhooks for:
 * - client.created / client.updated
 * - account.created / account.updated
 * - transaction.created / transaction.updated (incoming/outgoing)
 * - exchange.completed
 *
 * Register this URL in your IF dashboard:
 * https://yourdomain.com/api/webhooks/integrated-finance
 *
 * IF will provide a list of IP addresses to whitelist.
 * Whitelist them in your hosting firewall / Vercel Edge Config.
 */

import { NextRequest, NextResponse } from 'next/server';
import { syncTransactionToHubSpot, syncKycStatus } from '@/lib/hubspot';
import { calculatePointsEarned, applyEarnedPoints } from '@/lib/loyalty';
import type { Currency } from '@/types/wallet';

// ─── IF Webhook IP whitelist (add your IF-provided IPs here) ─────────────────
// const IF_ALLOWED_IPS = ['x.x.x.x', 'y.y.y.y'];

// ─── Webhook event types ──────────────────────────────────────────────────────

type IFWebhookEvent =
  | 'client.created'
  | 'client.updated'
  | 'account.created'
  | 'account.updated'
  | 'transaction.created'
  | 'transaction.updated'
  | 'outgoing-transfer.created'
  | 'outgoing-transfer.updated'
  | 'exchange.completed';

interface IFWebhookPayload {
  event:     IFWebhookEvent;
  timestamp: string;
  data:      Record<string, unknown>;
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    // Optional: IP whitelist check
    // const clientIp = req.headers.get('x-forwarded-for') ?? req.ip
    // if (!IF_ALLOWED_IPS.includes(clientIp)) {
    //   return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    // }

    const payload = await req.json() as IFWebhookPayload;
    const { event, data } = payload;

    console.log(`[IF Webhook] ${event}`, JSON.stringify(data).slice(0, 200));

    switch (event) {

      // ── Incoming money received ─────────────────────────────────────────────
      case 'transaction.created': {
        if (data.type !== 'CREDIT') break;

        // TODO: Look up wallet user by IF account ID from your database
        // const user = await db.walletUsers.findByIFAccountId(data.accountId)
        // if (!user) break

        // Earn loyalty points on incoming deposits too
        const amount    = data.amount as number;
        const currency  = data.currency as Currency;
        const tier      = 'bronze' as const; // fetch from DB in production

        const pointsEarned = calculatePointsEarned(amount, currency, tier);
        const pointsUpdate = applyEarnedPoints(0, 0, tier, pointsEarned);

        // Sync to HubSpot
        await syncTransactionToHubSpot(
          '3851', // Replace with user.hubspotContactId from DB
          {
            id:          data.id as string,
            walletUserId: 'from-webhook',
            type:        'deposit',
            status:      'completed',
            currency,
            amount,
            description: (data.description as string) || 'Incoming payment',
            reference:   data.reference as string,
            loyaltyPointsEarned: pointsEarned,
            createdAt:   data.createdAt as string,
            completedAt: data.completedAt as string,
          },
          {
            gbp:        currency === 'GBP' ? amount : 0,
            eur:        currency === 'EUR' ? amount : 0,
            totalSpent: 0,
          },
          pointsUpdate.newPoints,
          pointsUpdate.newTier
        );

        console.log(`[IF Webhook] Deposit credited: ${amount} ${currency}, ${pointsEarned} pts earned`);
        break;
      }

      // ── Outgoing transfer status update ─────────────────────────────────────
      case 'outgoing-transfer.updated': {
        const status = data.status as string;
        console.log(`[IF Webhook] Transfer ${data.id} → ${status}`);
        // TODO: Update transaction status in your DB, notify user via push/email
        break;
      }

      // ── FX exchange completed ────────────────────────────────────────────────
      case 'exchange.completed': {
        console.log(`[IF Webhook] Exchange completed: ${data.id}`);
        // TODO: Update both account balances in DB, sync to HubSpot
        break;
      }

      // ── Account created (triggered after KYC approval) ──────────────────────
      case 'account.created': {
        console.log(`[IF Webhook] Account created: ${data.id} (${data.currency})`);
        // TODO: Store IF account ID against wallet user in your DB
        break;
      }

      // ── Client status updated (KYC changes from IF's compliance layer) ──────
      case 'client.updated': {
        const clientStatus = data.status as string;
        if (clientStatus === 'ACTIVE') {
          // TODO: Look up user by IF client reference (= walletId)
          // await syncKycStatus(user.hubspotContactId, 'verified', data.id, true)
          console.log(`[IF Webhook] Client ${data.id} now ACTIVE`);
        } else if (clientStatus === 'SUSPENDED') {
          // await syncKycStatus(user.hubspotContactId, 'failed', data.id, false)
          console.log(`[IF Webhook] Client ${data.id} SUSPENDED`);
        }
        break;
      }

      default:
        console.log(`[IF Webhook] Unhandled event: ${event}`);
    }

    // Always return 200 quickly — IF will retry on non-200
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('[IF Webhook Error]', err);
    // Return 200 anyway to prevent IF from retrying a malformed payload
    return NextResponse.json({ received: true, error: 'Processing error' });
  }
}
