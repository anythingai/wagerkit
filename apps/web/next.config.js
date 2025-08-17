/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    // !! WARN !!
    // Dangerously allow production builds to successfully complete even if
    // your project has type errors.
    // !! WARN !!
    ignoreBuildErrors: false,
  },
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: false,
  },
  env: {
    NEXT_PUBLIC_AGENT_BASE_URL: process.env.NEXT_PUBLIC_AGENT_BASE_URL || 'http://localhost:3001',
    NEXT_PUBLIC_CHAIN_A_EXPLORER: process.env.NEXT_PUBLIC_CHAIN_A_EXPLORER || 'https://sepolia.etherscan.io',
    NEXT_PUBLIC_CHAIN_B_EXPLORER: process.env.NEXT_PUBLIC_CHAIN_B_EXPLORER || 'https://base-sepolia.blockscout.com',
  },
}

module.exports = nextConfig