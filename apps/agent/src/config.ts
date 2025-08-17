import dotenv from 'dotenv';
import { EnvironmentConfig, NetworkConfig, ContractConfig } from './types';

// Load environment variables
dotenv.config();

const requiredEnvVars = [
  'CHAIN_A_RPC',
  'CHAIN_B_RPC',
  'DEMO_PRIVATE_KEY',
];

// Validate required environment variables
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    throw new Error(`Missing required environment variable: ${envVar}`);
  }
}

// Network configurations
const chainAConfig: NetworkConfig = {
  chainId: 11155111, // Sepolia
  name: 'Sepolia',
  rpcUrl: process.env.CHAIN_A_RPC!,
  layerZeroEid: 40161,
  ccipChainSelector: process.env.SEPOLIA_CCIP_CHAIN_SELECTOR || 'TBD',
};

const chainBConfig: NetworkConfig = {
  chainId: 84532, // Base Sepolia
  name: 'Base Sepolia', 
  rpcUrl: process.env.CHAIN_B_RPC!,
  layerZeroEid: 40245,
  ccipChainSelector: process.env.BASE_SEPOLIA_CCIP_CHAIN_SELECTOR || 'TBD',
};

// Contract addresses (to be populated after deployment)
const contractConfig: ContractConfig = {
  // Chain A (Sepolia) contracts
  betExecutorA: process.env.BET_EXECUTOR_ADDRESS_A || '<TO_BE_DEPLOYED>',
  oAppA: process.env.OAPP_A_ADDRESS || '<TO_BE_DEPLOYED>',
  payoutManagerA: process.env.PAYOUT_MANAGER_ADDRESS_A || '<TO_BE_DEPLOYED>',
  mockTokenA: process.env.MOCK_TOKEN_ADDRESS_A || '<TO_BE_DEPLOYED>',
  
  // Chain B (Base Sepolia) contracts
  hedgeExecutorB: process.env.HEDGE_EXECUTOR_ADDRESS_B || '<TO_BE_DEPLOYED>',
  oAppB: process.env.OAPP_B_ADDRESS || '<TO_BE_DEPLOYED>',
  recipientVaultB: process.env.RECIPIENT_VAULT_ADDRESS_B || '<TO_BE_DEPLOYED>',
  mockTokenB: process.env.MOCK_TOKEN_ADDRESS_B || '<TO_BE_DEPLOYED>',
  
  // Network infrastructure
  layerZeroEndpointSepolia: '0x6EDCE65403992e310A62460808c4b910D972f10f',
  layerZeroEndpointBaseSepolia: '0x6EDCE65403992e310A62460808c4b910D972f10f',
  ccipRouterSepolia: '0x0BF3dE8c5D3e8A2B34D2BEeB17ABfCeBaf363A59',
  ccipRouterBaseSepolia: '0xD3b06cEbF099CE7DA4AcCf578aaebFDBd6e88a93',
};

// Main application configuration
export const config: EnvironmentConfig = {
  // Server settings
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development',
  
  // Contract configuration
  contracts: contractConfig,
  
  // Network configuration
  networks: {
    chainA: chainAConfig,
    chainB: chainBConfig,
  },
  
  // API keys and secrets (stub implementations for MVP)
  cdpApiKey: process.env.CDP_API_KEY || 'stub',
  cdpWalletSecret: process.env.CDP_WALLET_SECRET || 'stub',
  x402ApiKey: process.env.X402_API_KEY || 'stub',
  demoPrivateKey: process.env.DEMO_PRIVATE_KEY!,
  
  // Service settings
  enableMockMode: process.env.ENABLE_MOCK_MODE === 'true' || true, // Default to mock mode for MVP
  logLevel: (process.env.LOG_LEVEL as 'debug' | 'info' | 'warn' | 'error') || 'info',
};

// Configuration validation
export function validateConfig(): void {
  const errors: string[] = [];
  
  // Validate port
  if (config.port < 1 || config.port > 65535) {
    errors.push('Invalid port number');
  }
  
  // Validate RPC URLs
  if (!config.networks.chainA.rpcUrl.startsWith('http')) {
    errors.push('Invalid Chain A RPC URL');
  }
  
  if (!config.networks.chainB.rpcUrl.startsWith('http')) {
    errors.push('Invalid Chain B RPC URL');
  }
  
  // Validate private key format (should be hex string starting with 0x)
  if (!config.demoPrivateKey.match(/^0x[a-fA-F0-9]{64}$/)) {
    errors.push('Invalid private key format');
  }
  
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
  }
}

// Helper functions for configuration access
export const getChainConfig = (chain: 'A' | 'B'): NetworkConfig => {
  return chain === 'A' ? config.networks.chainA : config.networks.chainB;
};

export const getContractAddress = (contract: keyof ContractConfig): string => {
  const address = config.contracts[contract];
  if (address === '<TO_BE_DEPLOYED>') {
    throw new Error(`Contract ${contract} has not been deployed yet`);
  }
  return address;
};

export const isContractDeployed = (contract: keyof ContractConfig): boolean => {
  return config.contracts[contract] !== '<TO_BE_DEPLOYED>';
};

// Environment-specific configurations
export const isDevelopment = (): boolean => config.nodeEnv === 'development';
export const isProduction = (): boolean => config.nodeEnv === 'production';
export const isTesting = (): boolean => config.nodeEnv === 'test';

// Default export for easy importing
export default config;