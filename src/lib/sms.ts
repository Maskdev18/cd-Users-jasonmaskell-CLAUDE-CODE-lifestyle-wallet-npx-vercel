/**
 * SMS + 2FA via Twilio
 *
 * Env vars required (add to .env.local and Vercel):
 *   TWILIO_ACCOUNT_SID    — from console.twilio.com
 *   TWILIO_AUTH_TOKEN     — from console.twilio.com
 *   TWILIO_PHONE_NUMBER   — your Twilio sender number e.g. +441234567890
 *
 * Falls back to console.log when credentials not set (sandbox mode)
 */

function isTwilioConfigured(): boolean {
  return !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  );
}

export async function sendSMS(to: string, body: string): Promise<void> {
  if (!isTwilioConfigured()) {
    console.log('[SMS SANDBOX]', to, body);
    return;
  }

  try {
    const twilio = (await import('twilio')).default;
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID!,
      process.env.TWILIO_AUTH_TOKEN!
    );
    await client.messages.create({
      from: process.env.TWILIO_PHONE_NUMBER!,
      to,
      body,
    });
  } catch (err) {
    console.error('[sms] sendSMS failed:', err);
  }
}

export async function sendOTP(
  to: string,
  otp: string,
  expiresMinutes: number
): Promise<void> {
  await sendSMS(
    to,
    `Your Lifestyle Money verification code is: ${otp}. Valid for ${expiresMinutes} minutes. Do not share this code.`
  );
}

export async function sendTransactionAlert(
  to: string,
  opts: {
    type: 'credit' | 'debit';
    amount: string;
    currency: string;
    description: string;
    balance: string;
  }
): Promise<void> {
  const { type, amount, currency, description, balance } = opts;
  await sendSMS(
    to,
    `Lifestyle Money: ${
      type === 'credit' ? 'Money received' : 'Payment sent'
    } ${amount} ${currency}. ${description}. Balance: ${balance}. Not you? Call us immediately.`
  );
}

export async function sendBulkPaymentApprovalSMS(
  to: string,
  opts: {
    businessName: string;
    totalAmount: string;
    currency: string;
    recipientCount: number;
  }
): Promise<void> {
  const { businessName, totalAmount, currency, recipientCount } = opts;
  await sendSMS(
    to,
    `Lifestyle Money: ${businessName} has requested approval for a bulk payment of ${totalAmount} ${currency} to ${recipientCount} recipients. Open your Lifestyle Money app to approve or reject.`
  );
}

export async function sendSecurityAlertSMS(
  to: string,
  opts: { event: string; location?: string }
): Promise<void> {
  const { event, location } = opts;
  await sendSMS(
    to,
    `Lifestyle Money SECURITY ALERT: ${event}${location ? ` from ${location}` : ''}. If this wasn't you, contact us immediately.`
  );
}
