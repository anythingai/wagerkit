// =============================================================================
// API REQUEST/RESPONSE TYPES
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
// CONTRACT INTERACTION TYPES
// =============================================================================

export interface ContractConfig {
  // Chain A (Sepolia) contracts
  betExecutorA: string;
  oAppA: string;
  payoutManagerA: string;
  mockTokenA: string;
  
  // Chain B (Base Sepolia) contracts  
  hedgeExecutorB: string;
  oAppB: string;
  recipientVaultB: string;
  mockTokenB: string;
  
  // Network endpoints
  layerZeroEndpointSepolia: string;
  layerZeroEndpointBaseSepolia: string;
  ccipRouterSepolia: string;
  ccipRouterBaseSepolia: string;
}

export interface NetworkConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  layerZeroEid?: number;
  ccipChainSelector?: string;
}

// Contract Event Types based on the ABIs
export interface BetPlacedEvent {
  user: string;
  asset: string;
  amount: bigint;
  data: string;
  ref: string;
}

export interface HedgeRequestedEvent {
  msgId: string;
  payload: string;
  sender: string;
}

export interface PayoutRequestedEvent {
  to: string;
  amount: bigint;
  dstSelector: bigint;
  ref: string;
  messageId: string;
}

export interface HedgeExecutedEvent {
  ref: string;
  plan: string;
  executor: string;
  success: boolean;
}

export interface PayoutDistributedEvent {
  ref: string;
  recipient: string;
  amount: bigint;
  token: string;
}

// =============================================================================
// SERVICE INTERFACE TYPES
// =============================================================================

export interface IOddsService {
  getOdds(marketId: string): Promise<MarketOdds>;
  calculateEV(odds: MarketOdds, stake: number): Promise<number>;
}

export interface IWalletService {
  getAddress(): Promise<string>;
  getBalance(token?: string): Promise<string>;
  signTransaction(tx: Record<string, unknown>): Promise<string>;
}

export interface IX402Service {
  charge(action: string, amount: number): Promise<X402Charge>;
  getLedger(): Promise<X402Charge[]>;
}

export interface IContractService {
  // Chain A operations
  placeBet(asset: string, amount: string, data: string): Promise<string>;
  sendHedge(payload: string): Promise<string>;
  requestPayout(to: string, amount: string, dstChain: string, token: string): Promise<string>;
  
  // Chain B operations
  executeHedge(plan: string): Promise<string>;
  distributePayout(ref: string): Promise<void>;
  
  // Event monitoring
  monitorBetEvents(): Promise<void>;
  monitorHedgeEvents(): Promise<void>;
  monitorPayoutEvents(): Promise<void>;
}

export interface ILayerZeroService {
  sendMessage(dstEid: number, payload: string): Promise<string>;
  getMessageStatus(msgId: string): Promise<MessageStatus>;
  estimateFees(dstEid: number, payload: string): Promise<bigint>;
}

export interface ICCIPService {
  sendMessage(dstChain: string, to: string, data: string): Promise<string>;
  getMessageStatus(messageId: string): Promise<MessageStatus>;
  estimateFees(dstChain: string, to: string, data: string): Promise<bigint>;
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

export type MessageStatus = 'pending' | 'confirmed' | 'failed' | 'delivered';

export interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: string;
  context?: Record<string, unknown>;
}

export interface MockData {
  odds: Record<string, MarketOdds>;
  routes: Record<string, RouteStrategy>;
  transactions: Record<string, string>;
}

// =============================================================================
// ENVIRONMENT CONFIGURATION
// =============================================================================

export interface EnvironmentConfig {
  // Server configuration
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  
  // Contract addresses (loaded from deployment)
  contracts: ContractConfig;
  
  // Network configuration
  networks: {
    chainA: NetworkConfig;
    chainB: NetworkConfig;
  };
  
  // API keys and secrets
  cdpApiKey: string;
  cdpWalletSecret: string;
  x402ApiKey: string;
  demoPrivateKey: string;
  
  // Service settings
  enableMockMode: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

// =============================================================================
// ERROR TYPES
// =============================================================================

export class AgentError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public context?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AgentError';
  }
}

export class ContractError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'CONTRACT_ERROR', 500, context);
    this.name = 'ContractError';
  }
}

export class WalletError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'WALLET_ERROR', 500, context);
    this.name = 'WalletError';
  }
}

export class ValidationError extends AgentError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', 400, context);
    this.name = 'ValidationError';
  }
}