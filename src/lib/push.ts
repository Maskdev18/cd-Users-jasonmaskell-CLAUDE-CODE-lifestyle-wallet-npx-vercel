/**
 * Push Notifications via Firebase Cloud Messaging (FCM)
 *
 * Env vars required (add to .env.local and Vercel):
 *   FIREBASE_PROJECT_ID        — from Firebase console
 *   FIREBASE_CLIENT_EMAIL      — service account email
 *   FIREBASE_PRIVATE_KEY       — service account private key (with \n preserved)
 *
 * Falls back to console.log when credentials not set (sandbox mode)
 *
 * Device tokens are stored per user in their wallet record (fcmToken field).
 * Frontend must call POST /api/wallet/push/register with the FCM token after login.
 */

import * as admin from 'firebase-admin';
import { getWalletUserById } from './db/file-adapter';

function isFirebaseConfigured(): boolean {
  return !!(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  );
}

function initFirebase(): void {
  if (!isFirebaseConfigured()) return;
  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // Replace literal \n in env var with real newlines
        privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
      }),
    });
  }
}

// Initialise eagerly at module load (no-op when env vars missing)
initFirebase();

export async function sendPushNotification(
  token: string,
  opts: { title: string; body: string; data?: Record<string, string> }
): Promise<void> {
  if (!isFirebaseConfigured() || admin.apps.length === 0) {
    console.log('[PUSH SANDBOX]', token.slice(0, 8) + '...', opts.title, opts.body);
    return;
  }

  try {
    await admin.messaging().send({
      token,
      notification: {
        title: opts.title,
        body: opts.body,
      },
      data: opts.data,
    });
  } catch (err) {
    console.error('[push] sendPushNotification failed:', err);
  }
}

export async function sendToUser(
  walletUserId: string,
  opts: { title: string; body: string; data?: Record<string, string> }
): Promise<void> {
  const dbUser = await getWalletUserById(walletUserId);
  if (!dbUser?.fcmToken) {
    console.log(`[push] No FCM token for user ${walletUserId} — skipping`);
    return;
  }
  await sendPushNotification(dbUser.fcmToken, opts);
}

export async function pushTransactionAlert(
  walletUserId: string,
  opts: {
    type: 'credit' | 'debit';
    amount: string;
    currency: string;
    description: string;
  }
): Promise<void> {
  await sendToUser(walletUserId, {
    title: opts.type === 'credit' ? '💰 Money received' : '💳 Payment sent',
    body: `${opts.amount} ${opts.currency} — ${opts.description}`,
  });
}

export async function pushApprovalRequired(
  walletUserId: string,
  opts: { businessName: string; totalAmount: string; currency: string }
): Promise<void> {
  await sendToUser(walletUserId, {
    title: '⚠️ Payment approval required',
    body: `${opts.businessName} is requesting ${opts.totalAmount} ${opts.currency}. Tap to review.`,
  });
}

export async function pushApprovalCompleted(
  walletUserId: string,
  opts: { approved: boolean; businessName: string }
): Promise<void> {
  await sendToUser(walletUserId, {
    title: opts.approved ? '✅ Payment approved' : '❌ Payment rejected',
    body: `${opts.businessName} bulk payment ${opts.approved ? 'has been processed' : 'was rejected'}.`,
  });
}

export async function pushPointsEarned(
  walletUserId: string,
  opts: { points: number; description: string }
): Promise<void> {
  await sendToUser(walletUserId, {
    title: '⭐ Points earned',
    body: `+${opts.points.toLocaleString()} points — ${opts.description}`,
  });
}

export async function pushSecurityAlert(
  walletUserId: string,
  opts: { event: string }
): Promise<void> {
  await sendToUser(walletUserId, {
    title: '🔒 Security alert',
    body: opts.event,
  });
}
