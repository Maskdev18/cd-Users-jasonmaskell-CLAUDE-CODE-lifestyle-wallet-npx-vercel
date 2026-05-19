/**
 * Companies House API client
 * Free API — register at https://developer.company-information.service.gov.uk/
 * Set COMPANIES_HOUSE_API_KEY in .env.local
 * Docs: https://developer-specs.company-information.service.gov.uk/
 */

const CH_BASE = 'https://api.company-information.service.gov.uk';

export interface CompaniesHouseCompany {
  company_number: string;
  company_name: string;
  company_status: string; // 'active' | 'dissolved' | 'liquidation' etc.
  company_type: string;
  date_of_creation: string;
  registered_office_address: {
    address_line_1?: string;
    address_line_2?: string;
    locality?: string;
    postal_code?: string;
    country?: string;
  };
}

export interface CHVerificationResult {
  valid: boolean;
  company?: CompaniesHouseCompany;
  error?: string;
}

export async function verifyCompanyNumber(companyNumber: string): Promise<CHVerificationResult> {
  const apiKey = process.env.COMPANIES_HOUSE_API_KEY;

  // If no API key, skip verification (sandbox mode)
  if (!apiKey) {
    console.warn('[CompaniesHouse] No API key set — skipping verification (sandbox mode)');
    return {
      valid: true,
      company: {
        company_number: companyNumber,
        company_name: 'Sandbox Company Ltd',
        company_status: 'active',
        company_type: 'ltd',
        date_of_creation: '2020-01-01',
        registered_office_address: { address_line_1: '1 Test Street', locality: 'London', postal_code: 'EC1A 1BB' },
      },
    };
  }

  try {
    const normalised = companyNumber.trim().toUpperCase().replace(/\s/g, '');
    const res = await fetch(`${CH_BASE}/company/${normalised}`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`,
      },
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (res.status === 404) return { valid: false, error: 'Company not found. Please check the number.' };
    if (res.status === 401) return { valid: false, error: 'Companies House API key invalid.' };
    if (!res.ok) return { valid: false, error: `Companies House lookup failed (${res.status}).` };

    const data: CompaniesHouseCompany = await res.json();

    if (data.company_status !== 'active') {
      return { valid: false, error: `Company is not active (status: ${data.company_status}). Only active companies may register.` };
    }

    return { valid: true, company: data };
  } catch (err) {
    console.error('[CompaniesHouse] lookup error', err);
    return { valid: false, error: 'Could not reach Companies House. Please try again.' };
  }
}
