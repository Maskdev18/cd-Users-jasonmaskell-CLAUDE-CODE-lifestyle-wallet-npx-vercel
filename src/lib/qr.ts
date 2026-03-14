/**
 * lifestyle.money Wallet — QR Code Generator
 * Generates static and dynamic payment QR codes
 */

import { v4 as uuidv4 } from 'uuid';
import type { QrPaymentData, Currency, QrAction } from '@/types/wallet';

// ─── QR payload builder ───────────────────────────────────────────────────────

/**
 * Build the data payload encoded into a QR code
 */
export function buildQrPayload(data: QrPaymentData): string {
  const payload = {
    v: '1',                          // schema version
    app: 'lifestyle.money',
    wid: data.walletId,
    type: data.type,
    action: data.action,
    ...(data.currency && { cur: data.currency }),
    ...(data.amount && { amt: data.amount }),
    ...(data.reference && { ref: data.reference }),
    ...(data.description && { desc: data.description }),
    ...(data.expiresAt && { exp: data.expiresAt }),
    ...(data.ticketId && { tid: data.ticketId }),
    ts: Date.now(),
  };

  return JSON.stringify(payload);
}

/**
 * Parse a QR payload string back to QrPaymentData
 */
export function parseQrPayload(raw: string): QrPaymentData | null {
  try {
    const parsed = JSON.parse(raw);
    if (parsed.app !== 'lifestyle.money') return null;

    return {
      walletId: parsed.wid,
      type: parsed.type,
      action: parsed.action,
      currency: parsed.cur,
      amount: parsed.amt,
      reference: parsed.ref,
      description: parsed.desc,
      expiresAt: parsed.exp,
      ticketId: parsed.tid,
    };
  } catch {
    return null;
  }
}

// ─── QR factory functions ─────────────────────────────────────────────────────

/**
 * Static QR — for receiving any amount in preferred currency
 * Stays constant, no expiry
 */
export function buildStaticReceiveQr(
  walletId: string,
  preferredCurrency: Currency
): QrPaymentData {
  return {
    walletId,
    type: 'static',
    action: 'receive',
    currency: preferredCurrency,
  };
}

/**
 * Dynamic QR — for a specific payment request
 * Expires after 15 minutes
 */
export function buildDynamicPaymentQr(
  walletId: string,
  amount: number,
  currency: Currency,
  description?: string
): QrPaymentData {
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  return {
    walletId,
    type: 'dynamic',
    action: 'pay',
    currency,
    amount,
    reference: uuidv4(),
    description,
    expiresAt,
  };
}

/**
 * Ticket QR — for blockchain ticket verification at event entry
 */
export function buildTicketVerificationQr(
  walletId: string,
  ticketId: string
): QrPaymentData {
  return {
    walletId,
    type: 'static',
    action: 'ticket',
    ticketId,
    reference: uuidv4(),
  };
}

// ─── QR validation ────────────────────────────────────────────────────────────

export function isQrExpired(data: QrPaymentData): boolean {
  if (!data.expiresAt) return false;
  return new Date(data.expiresAt) < new Date();
}

// ─── Formatters ───────────────────────────────────────────────────────────────

export function formatQrAmount(amount: number, currency: Currency): string {
  const major = amount / 100;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
  }).format(major);
}

export function qrActionLabel(action: QrAction): string {
  const labels: Record<QrAction, string> = {
    receive: 'Receive Payment',
    pay: 'Make Payment',
    ticket: 'Event Ticket',
  };
  return labels[action];
}
