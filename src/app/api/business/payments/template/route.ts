import { NextResponse } from 'next/server';
import { generateCSVTemplate } from '@/lib/bulk-payment-parser';

export async function GET() {
  const csv = generateCSVTemplate();
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="lifestyle-money-bulk-payments-template.csv"',
    },
  });
}
