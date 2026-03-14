/**
 * lifestyle.money Wallet — HubSpot Property Setup Script
 * Run once: npm run setup:hubspot
 * Creates all custom contact properties needed for the wallet in portal 139765330
 */

require('dotenv').config({ path: '.env.local' });
const https = require('https');

const TOKEN = process.env.HUBSPOT_API_TOKEN;
const BASE_URL = 'api.hubapi.com';

if (!TOKEN) {
  console.error('❌ HUBSPOT_API_TOKEN not found in .env.local');
  process.exit(1);
}

// ─── All custom wallet contact properties ────────────────────────────────────

const CONTACT_PROPERTIES = [
  // Wallet Identity
  {
    name: 'wallet_id',
    label: 'Wallet ID',
    description: 'Unique identifier for this user\'s lifestyle.money wallet',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'wallet_status',
    label: 'Wallet Status',
    description: 'Current status of the user\'s wallet',
    groupName: 'contactinformation',
    type: 'enumeration',
    fieldType: 'select',
    options: [
      { label: 'Pending Registration', value: 'pending_registration', displayOrder: 0 },
      { label: 'Pending KYC', value: 'pending_kyc', displayOrder: 1 },
      { label: 'Active', value: 'active', displayOrder: 2 },
      { label: 'Suspended', value: 'suspended', displayOrder: 3 },
      { label: 'Closed', value: 'closed', displayOrder: 4 },
    ],
  },
  {
    name: 'wallet_created_date',
    label: 'Wallet Created Date',
    description: 'Date the user\'s wallet was created',
    groupName: 'contactinformation',
    type: 'date',
    fieldType: 'date',
  },
  {
    name: 'last_transaction_date',
    label: 'Last Transaction Date',
    description: 'Date of the user\'s most recent wallet transaction',
    groupName: 'contactinformation',
    type: 'datetime',
    fieldType: 'date',
  },

  // KYC & Age Verification
  {
    name: 'kyc_status',
    label: 'KYC Status',
    description: 'Know Your Customer verification status',
    groupName: 'contactinformation',
    type: 'enumeration',
    fieldType: 'select',
    options: [
      { label: 'Not Started', value: 'not_started', displayOrder: 0 },
      { label: 'In Progress', value: 'in_progress', displayOrder: 1 },
      { label: 'Pending Review', value: 'pending_review', displayOrder: 2 },
      { label: 'Verified', value: 'verified', displayOrder: 3 },
      { label: 'Failed', value: 'failed', displayOrder: 4 },
      { label: 'Expired', value: 'expired', displayOrder: 5 },
    ],
  },
  {
    name: 'kyc_provider_ref',
    label: 'KYC Provider Reference',
    description: 'Reference ID from the age/identity verification provider',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'age_verified',
    label: 'Age Verified',
    description: 'Whether the user has passed age verification (18+)',
    groupName: 'contactinformation',
    type: 'bool',
    fieldType: 'booleancheckbox',
    options: [
      { label: 'Yes', value: 'true', displayOrder: 0 },
      { label: 'No', value: 'false', displayOrder: 1 },
    ],
  },
  {
    name: 'age_verified_date',
    label: 'Age Verified Date',
    description: 'Timestamp when age verification was passed',
    groupName: 'contactinformation',
    type: 'datetime',
    fieldType: 'date',
  },

  // Balances
  {
    name: 'wallet_gbp_balance',
    label: 'GBP Balance',
    description: 'Current GBP wallet balance (in pence)',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'wallet_eur_balance',
    label: 'EUR Balance',
    description: 'Current EUR wallet balance (in cents)',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'preferred_currency',
    label: 'Preferred Currency',
    description: 'User\'s preferred display currency',
    groupName: 'contactinformation',
    type: 'enumeration',
    fieldType: 'select',
    options: [
      { label: 'GBP (£)', value: 'GBP', displayOrder: 0 },
      { label: 'EUR (€)', value: 'EUR', displayOrder: 1 },
    ],
  },
  {
    name: 'total_deposited',
    label: 'Total Deposited (GBP)',
    description: 'Lifetime total amount deposited, normalised to GBP',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'total_spent',
    label: 'Total Spent (GBP)',
    description: 'Lifetime total amount spent from wallet, normalised to GBP',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },

  // Micro Wallet Partner
  {
    name: 'micro_wallet_account_id',
    label: 'Micro Wallet Account ID',
    description: 'Account ID from the third-party micro wallet partner',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },

  // Loyalty
  {
    name: 'loyalty_points',
    label: 'Loyalty Points',
    description: 'Current loyalty points balance',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'loyalty_points_lifetime',
    label: 'Loyalty Points (Lifetime)',
    description: 'Total loyalty points ever earned (never decremented)',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'loyalty_tier',
    label: 'Loyalty Tier',
    description: 'Current loyalty programme tier',
    groupName: 'contactinformation',
    type: 'enumeration',
    fieldType: 'select',
    options: [
      { label: 'Bronze', value: 'bronze', displayOrder: 0 },
      { label: 'Silver', value: 'silver', displayOrder: 1 },
      { label: 'Gold', value: 'gold', displayOrder: 2 },
      { label: 'Platinum', value: 'platinum', displayOrder: 3 },
    ],
  },
  {
    name: 'loyalty_tier_updated_date',
    label: 'Loyalty Tier Updated Date',
    description: 'Date the loyalty tier was last changed',
    groupName: 'contactinformation',
    type: 'datetime',
    fieldType: 'date',
  },

  // Blockchain / Tickets
  {
    name: 'nft_ticket_count',
    label: 'NFT Ticket Count',
    description: 'Number of blockchain-backed tickets currently held',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'crypto_wallet_address',
    label: 'Crypto Wallet Address',
    description: 'User\'s connected external crypto wallet address',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'crypto_enabled',
    label: 'Crypto Enabled',
    description: 'Whether user has connected a crypto service',
    groupName: 'contactinformation',
    type: 'bool',
    fieldType: 'booleancheckbox',
    options: [
      { label: 'Yes', value: 'true', displayOrder: 0 },
      { label: 'No', value: 'false', displayOrder: 1 },
    ],
  },

  // Marketing & Consent
  {
    name: 'marketing_opt_in',
    label: 'In-Wallet Marketing Opt-In',
    description: 'User has consented to in-wallet marketing listings',
    groupName: 'contactinformation',
    type: 'bool',
    fieldType: 'booleancheckbox',
    options: [
      { label: 'Yes', value: 'true', displayOrder: 0 },
      { label: 'No', value: 'false', displayOrder: 1 },
    ],
  },
  {
    name: 'marketing_opt_in_date',
    label: 'Marketing Opt-In Date',
    description: 'Timestamp when user opted into in-wallet marketing',
    groupName: 'contactinformation',
    type: 'datetime',
    fieldType: 'date',
  },
  {
    name: 'wallet_app_version',
    label: 'Wallet App Version',
    description: 'Version of the wallet app last used by this contact',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
];

// ─── API helpers ─────────────────────────────────────────────────────────────

function apiRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE_URL,
      path,
      method,
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function propertyExists(name) {
  const res = await apiRequest('GET', `/crm/v3/properties/contacts/${name}`);
  return res.status === 200;
}

async function createProperty(prop) {
  const exists = await propertyExists(prop.name);
  if (exists) {
    console.log(`  ⏭  Skipped (already exists): ${prop.name}`);
    return;
  }

  const res = await apiRequest('POST', '/crm/v3/properties/contacts', prop);
  if (res.status === 201) {
    console.log(`  ✅ Created: ${prop.label} (${prop.name})`);
  } else {
    console.error(`  ❌ Failed: ${prop.name} — ${res.status}`, JSON.stringify(res.body?.message || res.body));
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🏦 lifestyle.money Wallet — HubSpot Setup');
  console.log(`📡 Portal: 139765330 (EU1)`);
  console.log(`🔑 Token: ${TOKEN.slice(0, 20)}...`);
  console.log(`\n📋 Creating ${CONTACT_PROPERTIES.length} custom contact properties...\n`);

  for (const prop of CONTACT_PROPERTIES) {
    await createProperty(prop);
  }

  console.log('\n✅ HubSpot property setup complete!');
  console.log('👉 View at: https://app-eu1.hubspot.com/property-settings/139765330/contacts\n');
}

main().catch(console.error);
