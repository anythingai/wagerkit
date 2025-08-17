// =============================================================================
// APPLICATION CONSTANTS
// =============================================================================

export const APP_CONFIG = {
  name: 'WagerKit',
  version: '1.0.0',
  description: 'Omnichain Betting Platform with LayerZero & Chainlink CCIP',
} as const;

// =============================================================================
// API CONFIGURATION
// =============================================================================

export const API_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_AGENT_BASE_URL || 'http://localhost:3001',
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
  retryDelay: 1000, // 1 second
} as const;

// =============================================================================
// BLOCKCHAIN CONFIGURATION
// =============================================================================

export const CHAINS = {
  A: {
    id: 11155111,
    name: 'Sepolia',
    shortName: 'Sepolia',
    currency: 'ETH',
    explorerUrl: process.env.NEXT_PUBLIC_CHAIN_A_EXPLORER || 'https://sepolia.etherscan.io',
    rpcUrl: 'https://sepolia.infura.io/v3/', // Will be configured with proper key
  },
  B: {
    id: 84532,
    name: 'Base Sepolia',
    shortName: 'Base',
    currency: 'ETH',
    explorerUrl: process.env.NEXT_PUBLIC_CHAIN_B_EXPLORER || 'https://base-sepolia.blockscout.com',
    rpcUrl: 'https://sepolia.base.org',
  }
} as const;

export const TRANSACTION_CONFIRMATIONS = {
  FAST: 1,
  STANDARD: 3,
  SAFE: 6,
} as const;

// =============================================================================
// MARKET CONFIGURATION
// =============================================================================

export const DEFAULT_MARKETS = [
  {
    id: 'match-001',
    name: 'Team A vs Team B',
    description: 'Soccer match with competitive odds',
    category: 'sports',
    isActive: true,
  },
  {
    id: 'match-002',
    name: 'Manchester vs Liverpool',
    description: 'Premier League fixture',
    category: 'sports',
    isActive: true,
  },
  {
    id: 'btc-price-up',
    name: 'BTC Price Direction',
    description: 'Will BTC price go up in next 24h?',
    category: 'crypto',
    isActive: true,
  },
  {
    id: 'eth-outperform-btc',
    name: 'ETH vs BTC Performance',
    description: 'Will ETH outperform BTC this week?',
    category: 'crypto',
    isActive: true,
  },
] as const;

export const DEFAULT_MARKET_ID = 'match-001';

// =============================================================================
// BETTING CONFIGURATION
// =============================================================================

export const BETTING_LIMITS = {
  MIN_STAKE: 1, // $1 minimum
  MAX_STAKE: 10000, // $10k maximum
  DEFAULT_STAKE: 25, // $25 default
  STAKE_INCREMENTS: [5, 10, 25, 50, 100, 250, 500, 1000],
} as const;

export const PAYOUT_LIMITS = {
  MIN_PAYOUT: 1, // $1 minimum
  MAX_PAYOUT: 100000, // $100k maximum
} as const;

// =============================================================================
// UI CONFIGURATION
// =============================================================================

export const UI_CONFIG = {
  REFRESH_INTERVAL: 30000, // 30 seconds
  POLLING_INTERVAL: 5000, // 5 seconds for active operations
  TOAST_DURATION: 5000, // 5 seconds
  ANIMATION_DURATION: 300, // 300ms
} as const;

export const BREAKPOINTS = {
  SM: 640,
  MD: 768,
  LG: 1024,
  XL: 1280,
  '2XL': 1536,
} as const;

// =============================================================================
// STATUS AND STATE CONSTANTS
// =============================================================================

export const WORKFLOW_STEPS = {
  IDLE: 'idle',
  PLANNING: 'planning',
  EXECUTING: 'executing',
  HEDGING: 'hedging',
  PAYOUT: 'payout',
  COMPLETED: 'completed',
} as const;

export const TRANSACTION_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  FAILED: 'failed',
  UNKNOWN: 'unknown',
} as const;

export const MESSAGE_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  FAILED: 'failed',
  DELIVERED: 'delivered',
} as const;

// =============================================================================
// COINBASE CDP CONFIGURATION (Stub)
// =============================================================================

export const CDP_CONFIG = {
  apiKey: process.env.CDP_API_KEY || 'stub_for_dev',
  walletSecret: process.env.CDP_WALLET_SECRET || 'stub_for_dev',
  networkId: 'base-sepolia',
  isMainnet: false,
} as const;

export const MOCK_WALLET_CONFIG = {
  // Mock wallet addresses for demo (deterministic)
  addresses: [
    '0x742d35Cc6635C0532925a3b8D7B853E6f7A8631b',
    '0x8ba1f109551bD432803012645Hac136c',
    '0x267be1c1d684f78cb4f6a176c4911b741e4ffdc0',
  ],
  defaultBalances: {
    eth: '0.1', // 0.1 ETH
    usdc: '1000', // $1000 USDC
  },
} as const;

// =============================================================================
// FAUCET AND FUNDING LINKS
// =============================================================================

export const FAUCET_LINKS = {
  SEPOLIA: [
    'https://sepoliafaucet.com/',
    'https://faucet.sepolia.dev/',
    'https://www.alchemy.com/faucets/ethereum-sepolia',
  ],
  BASE_SEPOLIA: [
    'https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet',
    'https://bridge.base.org/',
  ],
  USDC_FAUCET: [
    'https://faucet.circle.com/',
    'https://testnet.circle.com/faucet',
  ],
} as const;

// =============================================================================
// ERROR MESSAGES
// =============================================================================

export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network connection failed. Please try again.',
  INVALID_ADDRESS: 'Please enter a valid Ethereum address.',
  INSUFFICIENT_BALANCE: 'Insufficient balance for this operation.',
  TRANSACTION_FAILED: 'Transaction failed. Please try again.',
  API_UNAVAILABLE: 'Backend service is currently unavailable.',
  INVALID_AMOUNT: 'Please enter a valid amount.',
  MARKET_UNAVAILABLE: 'Selected market is currently unavailable.',
  WALLET_NOT_CONNECTED: 'Please connect your wallet first.',
  UNKNOWN_ERROR: 'An unexpected error occurred. Please try again.',
} as const;

// =============================================================================
// SUCCESS MESSAGES
// =============================================================================

export const SUCCESS_MESSAGES = {
  WALLET_CONNECTED: 'Wallet connected successfully!',
  BET_EXECUTED: 'Bet executed successfully!',
  HEDGE_COMPLETED: 'Hedge strategy executed successfully!',
  PAYOUT_INITIATED: 'Payout initiated successfully!',
  TRANSACTION_CONFIRMED: 'Transaction confirmed on blockchain!',
  RECEIPT_COPIED: 'Receipt copied to clipboard!',
  PROOF_GENERATED: 'Demo proof generated successfully!',
} as const;

// =============================================================================
// VALIDATION RULES
// =============================================================================

export const VALIDATION = {
  ETHEREUM_ADDRESS: /^0x[a-fA-F0-9]{40}$/,
  TRANSACTION_HASH: /^0x[a-fA-F0-9]{64}$/,
  AMOUNT: /^\d+(\.\d+)?$/,
  MARKET_ID: /^[a-zA-Z0-9-_]{1,100}$/,
} as const;

// =============================================================================
// DEMO AND TESTING
// =============================================================================

export const DEMO_CONFIG = {
  ENABLE_MOCK_DATA: true,
  SIMULATE_DELAYS: true,
  SHOW_DEBUG_INFO: process.env.NODE_ENV === 'development',
  DEFAULT_DEMO_RECEIPT: {
    wallet: '0x742d35Cc6635C0532925a3b8D7B853E6f7A8631b',
    chainA: 'Sepolia',
    chainB: 'Base Sepolia',
    marketId: 'match-001',
    stake: '25',
    ev: 0.07,
  },
} as const;

export const MOCK_TRANSACTION_HASHES = {
  BET: '0xa1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456',
  HEDGE: '0xb2c3d4e5f6789012345678901234567890abcdef1234567890abcdef1234567',
  CONFIRM: '0xc3d4e5f6789012345678901234567890abcdef1234567890abcdef12345678',
  CCIP_SEND: '0xd4e5f6789012345678901234567890abcdef1234567890abcdef123456789',
  CCIP_RECEIVE: '0xe5f6789012345678901234567890abcdef1234567890abcdef1234567890',
} as const;