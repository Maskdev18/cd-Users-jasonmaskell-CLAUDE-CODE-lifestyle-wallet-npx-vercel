import { BulkPayment, ValidationError } from '@/types/business';
import type { WhitelistedPayee } from '@/types/compliance';
import { v4 as uuidv4 } from 'uuid';

export interface ParseResult {
  payments: BulkPayment[];
  errors: ValidationError[];
  totalAmount: number;
  currency: 'GBP' | 'EUR';
}

const REQUIRED_FIELDS = ['recipient_name', 'amount', 'currency', 'reference', 'payment_type'];

// ─── CSV Parsing ──────────────────────────────────────────────────────────────

function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      inQuotes = !inQuotes;
    } else if (line[i] === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += line[i];
    }
  }
  values.push(current.trim());
  return values;
}

export function parseCSV(content: string): Array<{ rowNumber: number; data: Record<string, string> }> {
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  const rawHeaders = parseCSVLine(lines[0]);
  const headers = rawHeaders.map((h) =>
    h
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, ''),
  );

  return lines.slice(1).flatMap((line, i) => {
    const values = parseCSVLine(line);
    if (values.every((v) => !v)) return []; // skip blank rows
    const data: Record<string, string> = {};
    headers.forEach((h, idx) => {
      data[h] = values[idx] ?? '';
    });
    return [{ rowNumber: i + 2, data }];
  });
}

// ─── Excel Parsing ────────────────────────────────────────────────────────────

export async function parseExcel(buffer: Buffer): Promise<Array<{ rowNumber: number; data: Record<string, string> }>> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  return rows.map((row, i) => ({
    rowNumber: i + 2,
    data: Object.fromEntries(
      Object.entries(row).map(([key, val]) => [
        key
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, ''),
        String(val),
      ]),
    ),
  }));
}

// ─── Validation & Transform ───────────────────────────────────────────────────

function isWhitelisted(payment: BulkPayment, whitelist: WhitelistedPayee[]): boolean {
  return whitelist.some((w) => {
    if (w.paymentType !== payment.paymentType) return false;
    if (payment.paymentType === 'faster_payments') {
      return w.accountNumber === payment.recipientAccountNumber && w.sortCode === payment.recipientSortCode;
    }
    if (payment.paymentType === 'sepa') {
      return w.iban === payment.recipientIBAN;
    }
    if (payment.paymentType === 'wallet_transfer') {
      return (payment.recipientWalletId && w.walletId === payment.recipientWalletId) ||
        (payment.recipientEmail && w.walletId === payment.recipientEmail);
    }
    return false;
  });
}

export function validateAndTransform(
  rows: Array<{ rowNumber: number; data: Record<string, string> }>,
  batchId: string,
  options?: { whitelist?: WhitelistedPayee[]; whitelistEnabled?: boolean },
): ParseResult {
  const payments: BulkPayment[] = [];
  const errors: ValidationError[] = [];
  let totalAmount = 0;
  let batchCurrency: 'GBP' | 'EUR' | null = null;

  for (const { rowNumber, data } of rows) {
    const rowErrors: ValidationError[] = [];

    // Required fields
    for (const field of REQUIRED_FIELDS) {
      if (!data[field]) {
        rowErrors.push({ row: rowNumber, field, message: `${field} is required` });
      }
    }
    if (rowErrors.length) {
      errors.push(...rowErrors);
      continue;
    }

    // Currency
    const currency = data.currency.toUpperCase() as 'GBP' | 'EUR';
    if (!['GBP', 'EUR'].includes(currency)) {
      errors.push({ row: rowNumber, field: 'currency', message: `Must be GBP or EUR, got "${data.currency}"` });
      continue;
    }
    if (batchCurrency && batchCurrency !== currency) {
      errors.push({ row: rowNumber, field: 'currency', message: `Mixed currencies not allowed. Batch started as ${batchCurrency}` });
      continue;
    }
    batchCurrency = currency;

    // Payment type — bulk upload is restricted to Lifestyle Money wallet transfers only
    const paymentType = data.payment_type.toLowerCase().trim() as BulkPayment['paymentType'];
    if (paymentType === 'faster_payments' || paymentType === 'sepa') {
      errors.push({ row: rowNumber, field: 'payment_type', message: `Bulk upload only supports wallet_transfer. Use single payment for bank transfers` });
      continue;
    }
    if (paymentType !== 'wallet_transfer') {
      errors.push({ row: rowNumber, field: 'payment_type', message: `payment_type must be wallet_transfer` });
      continue;
    }

    // Wallet transfer fields
    if (!data.recipient_wallet_id && !data.recipient_email) {
      errors.push({ row: rowNumber, field: 'recipient_wallet_id', message: 'Either recipient_wallet_id or recipient_email required' });
    }

    if (errors.some((e) => e.row === rowNumber)) continue;

    // Amount
    const amount = parseFloat(data.amount);
    if (isNaN(amount) || amount <= 0) {
      errors.push({ row: rowNumber, field: 'amount', message: 'Must be a positive number' });
      continue;
    }
    if (amount > 10000) {
      errors.push({ row: rowNumber, field: 'amount', message: 'Single payment limit is £/€10,000' });
      continue;
    }

    // Sort code format
    if (paymentType === 'faster_payments') {
      const sc = data.sort_code.replace(/-/g, '');
      if (!/^\d{6}$/.test(sc)) {
        errors.push({ row: rowNumber, field: 'sort_code', message: 'Must be 6 digits (e.g. 20-00-00)' });
        continue;
      }
    }

    // IBAN format
    if (paymentType === 'sepa') {
      const iban = data.iban.replace(/\s/g, '');
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(iban)) {
        errors.push({ row: rowNumber, field: 'iban', message: 'Invalid IBAN format' });
        continue;
      }
    }

    // Reference length (FPS max 18 chars)
    if (data.reference.length > 18) {
      errors.push({ row: rowNumber, field: 'reference', message: 'Max 18 characters' });
      continue;
    }

    const amountMinor = Math.round(amount * 100);

    const payment: BulkPayment = {
      id: uuidv4(),
      batchId,
      rowNumber,
      recipientName: data.recipient_name,
      recipientAccountNumber: data.account_number || undefined,
      recipientSortCode: data.sort_code?.replace(/-/g, '') || undefined,
      recipientIBAN: data.iban?.replace(/\s/g, '') || undefined,
      recipientBIC: data.bic || undefined,
      recipientEmail: data.recipient_email || undefined,
      recipientWalletId: data.recipient_wallet_id || undefined,
      amount: amountMinor,
      currency,
      reference: data.reference,
      description: data.description || undefined,
      paymentType,
      status: 'pending',
    };

    if (options?.whitelistEnabled && options.whitelist?.length) {
      if (!isWhitelisted(payment, options.whitelist)) {
        errors.push({ row: rowNumber, field: 'recipient', message: `Recipient not on the approved whitelist` });
        continue;
      }
    }

    totalAmount += amountMinor;
    payments.push(payment);
  }

  return { payments, errors, totalAmount, currency: batchCurrency || 'GBP' };
}

// ─── CSV Template ─────────────────────────────────────────────────────────────

export function generateCSVTemplate(): string {
  const headers = [
    'recipient_name',
    'amount',
    'currency',
    'reference',
    'payment_type',
    'recipient_wallet_id',
    'recipient_email',
    'description',
  ];

  const examples = [
    ['John Smith',  '250.00', 'GBP', 'INV-001', 'wallet_transfer', 'lm-abc12345', '',                  'Invoice Jan'],
    ['Jane Doe',    '75.00',  'GBP', 'REF-002', 'wallet_transfer', '',            'jane@example.com',  'Refund'],
    ['Acme Events', '500.00', 'EUR', 'EVT-003', 'wallet_transfer', 'lm-xyz98765', '',                  'Event payout'],
  ];

  return [headers.join(','), ...examples.map((r) => r.join(','))].join('\n');
}
