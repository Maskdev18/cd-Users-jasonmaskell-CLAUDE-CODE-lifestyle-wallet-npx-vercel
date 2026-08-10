/**
 * lifestyle.money — HubSpot Outreach Property Setup
 * Run once: npm run setup:hubspot:outreach
 * Creates the custom contact properties used by the creator-outreach pipeline
 * (namespace: lm_outreach_* / lm_creator_*) in portal 139765330.
 */

require('dotenv').config({ path: '.env.local' });
const https = require('https');

const TOKEN = process.env.HUBSPOT_API_TOKEN;
const PORTAL_ID = process.env.HUBSPOT_PORTAL_ID || '139765330';
const BASE_URL = 'api.hubapi.com';

if (!TOKEN) {
  console.error('❌ HUBSPOT_API_TOKEN not found in .env.local');
  process.exit(1);
}

// ─── Outreach custom contact properties ───────────────────────────────────────

const CONTACT_PROPERTIES = [
  {
    name: 'lm_source',
    label: 'LM Source',
    description: 'Where this contact originated (e.g. creator_outreach)',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'lm_outreach_platform',
    label: 'Outreach Platform',
    description: 'Social platform the creator was discovered on',
    groupName: 'contactinformation',
    type: 'enumeration',
    fieldType: 'select',
    options: [
      { label: 'Instagram', value: 'instagram', displayOrder: 0 },
      { label: 'X (Twitter)', value: 'x', displayOrder: 1 },
    ],
  },
  {
    name: 'lm_creator_handle',
    label: 'Creator Handle',
    description: 'Public @handle of the creator (without the @)',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'lm_creator_profile_url',
    label: 'Creator Profile URL',
    description: 'Link to the creator\'s public profile',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'lm_creator_followers',
    label: 'Creator Followers',
    description: 'Public follower count at time of discovery',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'lm_creator_bio',
    label: 'Creator Bio',
    description: 'Public bio text captured at discovery',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'textarea',
  },
  {
    name: 'lm_creator_location',
    label: 'Creator Location',
    description: 'Public location captured at discovery',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'lm_creator_links',
    label: 'Creator Links',
    description: 'Public external links (Linktree, Beacons, booking pages, etc.)',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'textarea',
  },
  {
    name: 'lm_outreach_source_term',
    label: 'Outreach Source Term',
    description: 'Hashtag/keyword that surfaced this creator',
    groupName: 'contactinformation',
    type: 'string',
    fieldType: 'text',
  },
  {
    name: 'lm_outreach_score',
    label: 'Outreach Qualification Score',
    description: '0–100 fit score computed at discovery',
    groupName: 'contactinformation',
    type: 'number',
    fieldType: 'number',
  },
  {
    name: 'lm_outreach_has_business_contact',
    label: 'Has Public Business Contact',
    description: 'Whether a public business email or link was found (B2B basis)',
    groupName: 'contactinformation',
    type: 'bool',
    fieldType: 'booleancheckbox',
    options: [
      { label: 'Yes', value: 'true', displayOrder: 0 },
      { label: 'No', value: 'false', displayOrder: 1 },
    ],
  },
  {
    name: 'lm_outreach_consent_basis',
    label: 'Outreach Lawful Basis',
    description: 'Documented lawful basis for contacting this prospect',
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
        Authorization: `Bearer ${TOKEN}`,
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
  console.log('\n📣 lifestyle.money — HubSpot Outreach Setup');
  console.log(`📡 Portal: ${PORTAL_ID} (EU1)`);
  console.log(`🔑 Token: ${TOKEN.slice(0, 20)}...`);
  console.log(`\n📋 Creating ${CONTACT_PROPERTIES.length} custom outreach properties...\n`);

  for (const prop of CONTACT_PROPERTIES) {
    await createProperty(prop);
  }

  console.log('\n✅ Outreach property setup complete!');
  console.log(`👉 View at: https://app-eu1.hubspot.com/property-settings/${PORTAL_ID}/contacts\n`);
}

main().catch(console.error);
