/**
 * Transactional Email — SendGrid
 * Env vars required:
 *   SENDGRID_API_KEY — from app.sendgrid.com
 *   EMAIL_FROM       — verified sender address e.g. hello@lifestyle.money
 *   EMAIL_FROM_NAME  — display name e.g. "Lifestyle Money"
 *
 * Falls back to console.log in sandbox mode (no API key set)
 */

import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
const FROM_EMAIL = process.env.EMAIL_FROM ?? 'hello@lifestyle.money';
const FROM_NAME = process.env.EMAIL_FROM_NAME ?? 'Lifestyle Money';

if (SENDGRID_API_KEY) {
  sgMail.setApiKey(SENDGRID_API_KEY);
}

interface SendOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

async function send(opts: SendOptions): Promise<void> {
  if (!SENDGRID_API_KEY) {
    console.log(`[Email SANDBOX] To: ${opts.to} | Subject: ${opts.subject}`);
    return;
  }
  await sgMail.send({
    to: opts.to,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: opts.subject,
    html: opts.html,
    text: opts.text ?? opts.subject,
  });
}

// ── Template helpers ─────────────────────────────────────────────────────────

function baseTemplate(content: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8f7f4;font-family:Arial,sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#F5A623,#E8950C);padding:28px 32px;">
      <h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;">Lifestyle Money</h1>
    </div>
    <div style="padding:32px;">
      ${content}
    </div>
    <div style="padding:20px 32px;background:#f8f7f4;border-top:1px solid #e8e8e8;text-align:center;">
      <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Lifestyle Money. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;
}

function btn(url: string, label: string): string {
  return `<a href="${url}" style="display:inline-block;margin-top:20px;padding:14px 28px;background:#F5A623;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">${label}</a>`;
}

function h2(text: string): string {
  return `<h2 style="margin:0 0 12px;color:#1a1a2e;font-size:22px;">${text}</h2>`;
}

function p(text: string): string {
  return `<p style="margin:0 0 16px;color:#4a5568;font-size:15px;line-height:1.6;">${text}</p>`;
}

function pill(
  label: string,
  value: string,
  colour = '#F5A623',
): string {
  return `<div style="display:flex;justify-content:space-between;padding:12px 16px;background:#fafafa;border-radius:8px;margin-bottom:8px;"><span style="color:#94a3b8;font-size:14px;">${label}</span><span style="color:${colour};font-weight:700;font-size:14px;">${value}</span></div>`;
}

// ── Exported email functions ─────────────────────────────────────────────────

/** Welcome email sent immediately after wallet registration */
export async function sendWelcomeEmail(to: string, firstName: string): Promise<void> {
  const html = baseTemplate(`
    ${h2(`Welcome to Lifestyle Money, ${firstName}!`)}
    ${p("Your wallet has been created. To start sending, receiving and spending money, you'll need to complete a quick identity check — it only takes a couple of minutes.")}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/onboarding`, 'Complete identity check')}
    ${p("If you didn't create this account, please ignore this email.")}
  `);

  await send({
    to,
    subject: `Welcome to Lifestyle Money, ${firstName}`,
    html,
    text: `Welcome ${firstName}! Complete your identity check to activate your wallet: ${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/onboarding`,
  });
}

/** Transaction notification (credit or debit) */
export async function sendTransactionEmail(
  to: string,
  opts: {
    firstName: string;
    type: 'credit' | 'debit';
    amount: string;
    currency: string;
    description: string;
    reference: string;
    balance: string;
  },
): Promise<void> {
  const isCredit = opts.type === 'credit';
  const colour = isCredit ? '#22c55e' : '#ef4444';
  const sign = isCredit ? '+' : '-';
  const actionLabel = isCredit ? 'Money received' : 'Payment sent';

  const html = baseTemplate(`
    ${h2(`${actionLabel}`)}
    ${p(`Hi ${opts.firstName}, here's a summary of your recent transaction.`)}
    ${pill('Amount', `${sign}${opts.amount} ${opts.currency}`, colour)}
    ${pill('Description', opts.description)}
    ${pill('Reference', opts.reference)}
    ${pill('New balance', opts.balance)}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/dashboard`, 'View dashboard')}
  `);

  await send({
    to,
    subject: `${actionLabel}: ${sign}${opts.amount} ${opts.currency}`,
    html,
    text: `${actionLabel}: ${sign}${opts.amount} ${opts.currency}. Reference: ${opts.reference}. New balance: ${opts.balance}.`,
  });
}

/** KYC verification approved */
export async function sendKYCApprovedEmail(to: string, firstName: string): Promise<void> {
  const html = baseTemplate(`
    ${h2('Identity verified!')}
    ${p(`Great news, ${firstName} — your identity check has been approved. Your wallet is now fully active and ready to use.`)}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/dashboard`, 'Go to your wallet')}
  `);

  await send({
    to,
    subject: 'Your Lifestyle Money identity has been verified',
    html,
    text: `Hi ${firstName}, your identity has been verified. Your wallet is now active.`,
  });
}

/** KYC verification rejected */
export async function sendKYCRejectedEmail(
  to: string,
  firstName: string,
  reason?: string,
): Promise<void> {
  const reasonLine = reason
    ? p(`<strong>Reason:</strong> ${reason}`)
    : '';

  const html = baseTemplate(`
    ${h2('Identity check unsuccessful')}
    ${p(`Hi ${firstName}, unfortunately we were unable to verify your identity at this time.`)}
    ${reasonLine}
    ${p("Please try again — make sure your document is clear and all details are fully visible. If you continue to have problems, contact our support team.")}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/onboarding`, 'Try again')}
  `);

  await send({
    to,
    subject: 'Action required: Lifestyle Money identity check',
    html,
    text: `Hi ${firstName}, your identity check was unsuccessful. Please try again at: ${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/onboarding`,
  });
}

/** 2FA / OTP email */
export async function sendOTPEmail(
  to: string,
  otp: string,
  expiresMinutes: number,
): Promise<void> {
  const html = baseTemplate(`
    ${h2('Your verification code')}
    ${p('Use the code below to complete your sign-in. Do not share this code with anyone.')}
    <div style="text-align:center;margin:24px 0;">
      <span style="display:inline-block;padding:18px 36px;background:#f8f7f4;border:2px solid #F5A623;border-radius:12px;font-size:32px;font-weight:700;letter-spacing:8px;color:#1a1a2e;">${otp}</span>
    </div>
    ${p(`This code expires in <strong>${expiresMinutes} minutes</strong>. If you didn't request this, please ignore this email.`)}
  `);

  await send({
    to,
    subject: `${otp} — your Lifestyle Money verification code`,
    html,
    text: `Your Lifestyle Money verification code is: ${otp}. Expires in ${expiresMinutes} minutes.`,
  });
}

/** Ticket claim link sent to customer after purchase */
export async function sendTicketClaimEmail(
  to: string,
  opts: {
    firstName: string;
    eventName: string;
    claimUrl: string;
    expiresAt: string;
  },
): Promise<void> {
  const html = baseTemplate(`
    ${h2(`Your ticket for ${opts.eventName}`)}
    ${p(`Hi ${opts.firstName}, your ticket is ready. Click below to claim it to your Lifestyle Money wallet.`)}
    ${pill('Event', opts.eventName)}
    ${pill('Link expires', new Date(opts.expiresAt).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }))}
    ${btn(opts.claimUrl, 'Claim your ticket')}
    ${p('If the button doesn\'t work, copy this link into your browser:')}
    <p style="word-break:break-all;font-size:12px;color:#94a3b8;">${opts.claimUrl}</p>
  `);

  await send({
    to,
    subject: `Your ticket for ${opts.eventName}`,
    html,
    text: `Your ticket for ${opts.eventName} is ready. Claim it here: ${opts.claimUrl}`,
  });
}

/** Business account welcome email */
export async function sendBusinessWelcomeEmail(
  to: string,
  businessName: string,
): Promise<void> {
  const html = baseTemplate(`
    ${h2(`Welcome, ${businessName}`)}
    ${p("Your Lifestyle Money business account has been created. You can now manage bulk payments, issue event tickets, and more from your business dashboard.")}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/business/dashboard`, 'Go to business dashboard')}
  `);

  await send({
    to,
    subject: `Welcome to Lifestyle Money Business — ${businessName}`,
    html,
    text: `Your Lifestyle Money business account for ${businessName} is ready. Visit your dashboard: ${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/business/dashboard`,
  });
}

/** Sent to wallet owner when a business requests bulk payment approval */
export async function sendBulkPaymentApprovalEmail(
  to: string,
  opts: {
    firstName: string;
    businessName: string;
    totalAmount: string;
    currency: string;
    recipientCount: number;
    approvalUrl: string;
  },
): Promise<void> {
  const html = baseTemplate(`
    ${h2('Payment approval required')}
    ${p(`Hi ${opts.firstName}, <strong>${opts.businessName}</strong> has requested your approval for a bulk payment.`)}
    ${pill('Total amount', `${opts.totalAmount} ${opts.currency}`, '#ef4444')}
    ${pill('Recipients', String(opts.recipientCount))}
    ${pill('Business', opts.businessName)}
    ${p('This request will expire in 24 hours. Please review and approve or reject it in the app.')}
    ${btn(opts.approvalUrl, 'Review & approve')}
    ${p('If you did not expect this request, please contact our support team immediately.')}
  `);

  await send({
    to,
    subject: `Action required: ${opts.businessName} payment approval`,
    html,
    text: `${opts.businessName} needs your approval for a bulk payment of ${opts.totalAmount} ${opts.currency} to ${opts.recipientCount} recipients. Approve here: ${opts.approvalUrl}`,
  });
}

/** Sent to business after bulk payment batch is executed */
export async function sendBulkPaymentCompletedEmail(
  to: string,
  opts: {
    businessName: string;
    totalAmount: string;
    currency: string;
    recipientCount: number;
    batchRef: string;
  },
): Promise<void> {
  const html = baseTemplate(`
    ${h2('Bulk payment completed')}
    ${p(`Your bulk payment batch has been processed successfully.`)}
    ${pill('Business', opts.businessName)}
    ${pill('Total paid', `${opts.totalAmount} ${opts.currency}`, '#22c55e')}
    ${pill('Recipients', String(opts.recipientCount))}
    ${pill('Batch reference', opts.batchRef)}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/business/payments`, 'View payment history')}
  `);

  await send({
    to,
    subject: `Bulk payment completed — ${opts.batchRef}`,
    html,
    text: `Bulk payment ${opts.batchRef} completed. ${opts.totalAmount} ${opts.currency} paid to ${opts.recipientCount} recipients.`,
  });
}

/** Points redemption confirmation */
export async function sendPointsRedemptionEmail(
  to: string,
  opts: {
    firstName: string;
    pointsRedeemed: number;
    creditAmount: string;
    currency: string;
    newPointsBalance: number;
  },
): Promise<void> {
  const html = baseTemplate(`
    ${h2('Points redeemed!')}
    ${p(`Great news, ${opts.firstName} — your loyalty points have been converted to wallet credit.`)}
    ${pill('Points redeemed', opts.pointsRedeemed.toLocaleString(), '#F5A623')}
    ${pill('Credit added', `${opts.creditAmount} ${opts.currency}`, '#22c55e')}
    ${pill('Remaining points', opts.newPointsBalance.toLocaleString())}
    ${btn(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money'}/dashboard`, 'View your wallet')}
  `);

  await send({
    to,
    subject: `${opts.pointsRedeemed.toLocaleString()} points redeemed`,
    html,
    text: `You've redeemed ${opts.pointsRedeemed.toLocaleString()} points for ${opts.creditAmount} ${opts.currency}. Remaining balance: ${opts.newPointsBalance.toLocaleString()} points.`,
  });
}
