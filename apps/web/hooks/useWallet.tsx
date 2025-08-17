'use client';

import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { WalletState, CDPWalletInstance } from '@/lib/types';
import { walletService } from '@/lib/wallet';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/lib/constants';

// =============================================================================
// WALLET STATE MANAGEMENT
// =============================================================================

interface WalletAction {
  type: 'SET_LOADING' | 'SET_ERROR' | 'CONNECT_SUCCESS' | 'DISCONNECT' | 'UPDATE_BALANCES' | 'CLEAR_ERROR';
  payload?: any;
}

const initialState: WalletState = {
  address: null,
  balances: {
    eth: '0',
    usdc: '0',
  },
  isConnected: false,
  isLoading: false,
  error: null,
};

function walletReducer(state: WalletState, action: WalletAction): WalletState {
  switch (action.type) {
    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.payload,
        error: action.payload ? null : state.error,
      };
      
    case 'SET_ERROR':
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      };
      
    case 'CONNECT_SUCCESS':
      return {
        ...state,
        isLoading: false,
        error: null,
        address: action.payload.address,
        isConnected: true,
      };
      
    case 'DISCONNECT':
      return {
        ...initialState,
      };
      
    case 'UPDATE_BALANCES':
      return {
        ...state,
        balances: action.payload,
      };
      
    case 'CLEAR_ERROR':
      return {
        ...state,
        error: null,
      };
      
    default:
      return state;
  }
}

// =============================================================================
// WALLET CONTEXT
// =============================================================================

interface WalletContextType extends WalletState {
  connectWallet: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  clearError: () => void;
  simulateSpend: (amount: string, token: 'ETH' | 'USDC') => Promise<void>;
  simulateReceive: (amount: string, token: 'ETH' | 'USDC') => Promise<void>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

// =============================================================================
// WALLET PROVIDER
// =============================================================================

interface WalletProviderProps {
  children: ReactNode;
}

export function WalletProvider({ children }: WalletProviderProps) {
  const [state, dispatch] = useReducer(walletReducer, initialState);

  // Initialize wallet service on mount
  useEffect(() => {
    const initializeWallet = async () => {
      try {
        await walletService.initialize();
        
        // Check if wallet was previously connected
        const existingWallet = walletService.getCurrentWallet();
        if (existingWallet) {
          dispatch({ 
            type: 'CONNECT_SUCCESS', 
            payload: { address: existingWallet.address } 
          });
          
          // Load balances
          const balances = await walletService.getBalances();
          dispatch({ type: 'UPDATE_BALANCES', payload: balances });
        }
      } catch (error) {
        console.error('Failed to initialize wallet service:', error);
        dispatch({ 
          type: 'SET_ERROR', 
          payload: 'Failed to initialize wallet service' 
        });
      }
    };

    initializeWallet();
  }, []);

  // Auto-refresh balances when connected
  useEffect(() => {
    if (!state.isConnected) return;

    const refreshInterval = setInterval(async () => {
      try {
        const balances = await walletService.refreshBalance();
        dispatch({ type: 'UPDATE_BALANCES', payload: balances });
      } catch (error) {
        console.error('Failed to refresh balance:', error);
      }
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(refreshInterval);
  }, [state.isConnected]);

  // =============================================================================
  // WALLET ACTIONS
  // =============================================================================

  const connectWallet = async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    try {
      let wallet: CDPWalletInstance;
      
      // Try to connect to existing wallet first, otherwise create new one
      const existingWallet = walletService.getCurrentWallet();
      if (existingWallet) {
        wallet = existingWallet;
      } else {
        wallet = await walletService.connectWallet();
      }

      dispatch({ 
        type: 'CONNECT_SUCCESS', 
        payload: { address: wallet.address } 
      });

      // Load initial balances
      const balances = await walletService.getBalances();
      dispatch({ type: 'UPDATE_BALANCES', payload: balances });

      console.log(SUCCESS_MESSAGES.WALLET_CONNECTED);
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : ERROR_MESSAGES.UNKNOWN_ERROR;
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      console.error('Failed to connect wallet:', error);
    }
  };

  const disconnectWallet = async () => {
    try {
      await walletService.disconnectWallet();
      dispatch({ type: 'DISCONNECT' });
    } catch (error) {
      console.error('Failed to disconnect wallet:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to disconnect wallet' });
    }
  };

  const refreshBalance = async () => {
    if (!state.isConnected) {
      dispatch({ type: 'SET_ERROR', payload: ERROR_MESSAGES.WALLET_NOT_CONNECTED });
      return;
    }

    try {
      const balances = await walletService.refreshBalance();
      dispatch({ type: 'UPDATE_BALANCES', payload: balances });
    } catch (error) {
      console.error('Failed to refresh balance:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to refresh balance' });
    }
  };

  const clearError = () => {
    dispatch({ type: 'CLEAR_ERROR' });
  };

  const simulateSpend = async (amount: string, token: 'ETH' | 'USDC') => {
    if (!state.isConnected) {
      dispatch({ type: 'SET_ERROR', payload: ERROR_MESSAGES.WALLET_NOT_CONNECTED });
      return;
    }

    try {
      await walletService.simulateSpend(amount, token);
      await refreshBalance();
    } catch (error) {
      console.error('Failed to simulate spend:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to simulate transaction' });
    }
  };

  const simulateReceive = async (amount: string, token: 'ETH' | 'USDC') => {
    if (!state.isConnected) {
      dispatch({ type: 'SET_ERROR', payload: ERROR_MESSAGES.WALLET_NOT_CONNECTED });
      return;
    }

    try {
      await walletService.simulateReceive(amount, token);
      await refreshBalance();
    } catch (error) {
      console.error('Failed to simulate receive:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to simulate transaction' });
    }
  };

  // =============================================================================
  // CONTEXT VALUE
  // =============================================================================

  const contextValue: WalletContextType = {
    ...state,
    connectWallet,
    disconnectWallet,
    refreshBalance,
    clearError,
    simulateSpend,
    simulateReceive,
  };

  return (
    <WalletContext.Provider value={contextValue}>
      {children}
    </WalletContext.Provider>
  );
}

// =============================================================================
// WALLET HOOK
// =============================================================================

export function useWallet(): WalletContextType {
  const context = useContext(WalletContext);
  
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  
  return context;
}

// =============================================================================
// UTILITY HOOKS
// =============================================================================

/**
 * Hook to check if wallet has sufficient balance for a transaction
 */
export function useWalletBalance(requiredAmount: number, token: 'ETH' | 'USDC' = 'USDC') {
  const { balances, isConnected } = useWallet();
  
  const balance = token === 'ETH' ? parseFloat(balances.eth) : parseFloat(balances.usdc);
  const hasSufficientBalance = balance >= requiredAmount;
  const deficit = hasSufficientBalance ? 0 : requiredAmount - balance;
  
  return {
    balance,
    hasSufficientBalance,
    deficit,
    isConnected,
  };
}

/**
 * Hook for wallet connection status with automatic reconnection
 */
export function useWalletConnection() {
  const { isConnected, isLoading, error, connectWallet, disconnectWallet, clearError } = useWallet();
  
  const reconnect = React.useCallback(async () => {
    if (error) clearError();
    await connectWallet();
  }, [error, clearError, connectWallet]);
  
  return {
    isConnected,
    isLoading,
    error,
    connect: connectWallet,
    disconnect: disconnectWallet,
    reconnect,
    clearError,
  };
}

/**
 * Hook for onramp and faucet links
 */
export function useWalletFunding() {
  const { address, isConnected } = useWallet();
  
  const getOnrampUrl = React.useCallback(() => {
    return walletService.getOnrampUrl();
  }, []);
  
  const getFaucetUrls = React.useCallback(() => {
    return walletService.getFaucetUrls();
  }, []);
  
  return {
    address,
    isConnected,
    onrampUrl: getOnrampUrl(),
    faucetUrls: getFaucetUrls(),
  };
}

export default useWallet;