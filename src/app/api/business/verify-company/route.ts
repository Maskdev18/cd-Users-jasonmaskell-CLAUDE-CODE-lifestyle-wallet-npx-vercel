/**
 * GET /api/business/verify-company?number=12345678
 * Lightweight Companies House lookup for real-time frontend validation.
 * Returns { valid, company } on success or { valid: false, error } on failure.
 * Requires business session auth.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { verifyCompanyNumber } from '@/lib/companies-house';

export async function GET(req: NextRequest) {
  try {
    // Require a valid business session
    const session = await getBusinessSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const number = req.nextUrl.searchParams.get('number');
    if (!number || !number.trim()) {
      return NextResponse.json({ valid: false, error: 'Company number is required' }, { status: 400 });
    }

    const result = await verifyCompanyNumber(number.trim());
    return NextResponse.json(result);
  } catch (err) {
    console.error('[business/verify-company]', err);
    return NextResponse.json({ valid: false, error: 'Lookup failed. Please try again.' }, { status: 500 });
  }
}
