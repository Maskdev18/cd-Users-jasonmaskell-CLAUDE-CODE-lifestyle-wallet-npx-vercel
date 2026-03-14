/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['api.hubspot.com', 'f.hubspotusercontent.com'],
  },
};

module.exports = nextConfig;
