// Required env vars for Sentry (add to .env.local and Vercel environment variables):
//   NEXT_PUBLIC_SENTRY_DSN  — your Sentry project DSN
//   SENTRY_ORG              — your Sentry organisation slug
//   SENTRY_PROJECT          — your Sentry project slug

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['api.hubspot.com', 'f.hubspotusercontent.com'],
  },
};

const { withSentryConfig } = require('@sentry/nextjs');

module.exports = withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
});
