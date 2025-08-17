// =============================================================================
// FRONTEND TYPE DEFINITIONS
// =============================================================================

import { ReactNode } from 'react';

// Re-export backend types for consistency
export interface LedgerEntry {
  action: 'fetchOdds' | 'computeRoute' | 'placeBet' | 'hedge' | 'payout';
  amountUsd: number;
  ts: string;
  note?: string;
}

export interface Receipt {
  wallet: string;
  chainA: string;
  chainB: string;
  marketId: string;
  stake: string;
  ev: number;
  txA?: string;           // bet hash on A
  lzMsgIdA?: string;      // LZ message id from A  
  txB?: string;           // hedge hash on B
  confirmTxA?: string;    // confirmation hash on A
  ccipTxA?: string;       // CCIP send hash on A
  ccipRxB?: string;       // CCIP receive hash on B
  ledger: LedgerEntry[];
  createdAt: string;
}

// =============================================================================
// API REQUEST/RESPONSE TYPES (matching backend)
// =============================================================================

export interface PlanRequest {
  marketId: string;
}

export interface PlanResponse {
  odds: MarketOdds;
  route: RouteStrategy;
  estimatedEV: number;
}

export interface ExecuteRequest {
  marketId: string;
  stake: string;
}

export interface ExecuteResponse {
  x402: X402Charge[];
  txA: string;
}

export interface HedgeRequest {
  planId: string;
}

export interface HedgeResponse {
  lzMsgIdA: string;
  txB: string;
  confirmTxA: string;
}

export interface PayoutRequest {
  to: string;
  amount: string;
  dstChain: string;
}

export interface PayoutResponse {
  ccipTxA: string;
  ccipRxB: string;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  services: {
    contracts: boolean;
    wallet: boolean;
    rpc: boolean;
  };
}

// =============================================================================
// MARKET AND ODDS TYPES
// =============================================================================

export interface MarketOdds {
  marketId: string;
  homeOdds: number;
  awayOdds: number;
  drawOdds?: number;
  timestamp: number;
  source: string;
}

export interface RouteStrategy {
  chains: string[];
  hedge: string;
  confidence: number;
}

export interface X402Charge {
  action: string;
  amountUsd: number;
  description?: string;
}

// =============================================================================
// FRONTEND-SPECIFIC TYPES
// =============================================================================

export interface WalletState {
  address: string | null;
  balances: {
    eth: string;
    usdc: string;
  };
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface BettingWorkflowState {
  step: 'idle' | 'planning' | 'executing' | 'hedging' | 'payout' | 'completed';
  isLoading: boolean;
  error: string | null;
  
  // Plan step
  planData: PlanResponse | null;
  selectedMarket: string;
  
  // Execute step
  executeData: ExecuteResponse | null;
  stakeAmount: string;
  
  // Hedge step
  hedgeData: HedgeResponse | null;
  
  // Payout step
  payoutData: PayoutResponse | null;
  recipientAddress: string;
  payoutAmount: string;
  
  // Overall receipt
  receipt: Receipt | null;
}

export interface ApiState {
  isOnline: boolean;
  health: HealthCheckResponse | null;
  lastChecked: string | null;
  error: string | null;
}

// =============================================================================
// UI COMPONENT TYPES
// =============================================================================

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
  type?: 'button' | 'submit' | 'reset';
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface ToastProps {
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
  description?: string;
  duration?: number;
  onDismiss?: () => void;
}

// =============================================================================
// EXPLORER AND BLOCKCHAIN TYPES
// =============================================================================

export interface ExplorerUrls {
  chainA: string; // Sepolia
  chainB: string; // Base Sepolia
}

export interface TransactionLink {
  hash: string;
  chain: 'A' | 'B';
  type: 'bet' | 'hedge' | 'confirm' | 'ccip-send' | 'ccip-receive';
  explorerUrl: string;
}

// =============================================================================
// MARKET SELECTOR TYPES
// =============================================================================

export interface Market {
  id: string;
  name: string;
  description: string;
  category: 'sports' | 'crypto' | 'prediction';
  isActive: boolean;
  odds?: MarketOdds;
}

export interface MarketSelectorProps {
  markets: Market[];
  selectedMarket: string;
  onMarketChange: (marketId: string) => void;
  isLoading?: boolean;
}

// =============================================================================
// COINBASE CDP WALLET TYPES (Stub)
// =============================================================================

export interface CDPWalletConfig {
  apiKey: string;
  walletSecret: string;
  networkId: string;
  isMainnet: boolean;
}

export interface CDPWalletInstance {
  address: string;
  privateKey?: string;
  publicKey: string;
  networkId: string;
  createdAt: string;
}

// =============================================================================
// ERROR AND STATUS TYPES
// =============================================================================

export interface ApiError {
  message: string;
  code?: string;
  status?: number;
  details?: Record<string, unknown>;
}

export type TransactionStatus = 'pending' | 'confirmed' | 'failed' | 'unknown';
export type MessageStatus = 'pending' | 'confirmed' | 'failed' | 'delivered';

// =============================================================================
// CONSTANTS AND CONFIGURATION
// =============================================================================

export const CHAIN_NAMES = {
  A: 'Sepolia',
  B: 'Base Sepolia'
} as const;

export const TRANSACTION_TYPES = {
  BET: 'bet',
  HEDGE: 'hedge', 
  CONFIRM: 'confirm',
  CCIP_SEND: 'ccip-send',
  CCIP_RECEIVE: 'ccip-receive'
} as const;

export const BETTING_STEPS = {
  IDLE: 'idle',
  PLANNING: 'planning',
  EXECUTING: 'executing', 
  HEDGING: 'hedging',
  PAYOUT: 'payout',
  COMPLETED: 'completed'
} as const;

// =============================================================================
// UTILITY TYPES
// =============================================================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;