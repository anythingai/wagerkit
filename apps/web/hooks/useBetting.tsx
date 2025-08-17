'use client';

import React, { createContext, useContext, useReducer, useCallback, ReactNode } from 'react';
import { BettingWorkflowState, Receipt, LedgerEntry, PlanResponse, ExecuteResponse, HedgeResponse, PayoutResponse } from '@/lib/types';
import { apiClient } from '@/lib/api';
import { useWallet } from './useWallet';
import { WORKFLOW_STEPS, DEFAULT_MARKET_ID, BETTING_LIMITS, ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/lib/constants';

// =============================================================================
// BETTING WORKFLOW STATE MANAGEMENT
// =============================================================================

interface BettingAction {
  type: 'SET_STEP' | 'SET_LOADING' | 'SET_ERROR' | 'SET_MARKET' | 'SET_STAKE' | 'SET_PLAN_DATA' | 
        'SET_EXECUTE_DATA' | 'SET_HEDGE_DATA' | 'SET_PAYOUT_DATA' | 'SET_RECIPIENT' | 'SET_PAYOUT_AMOUNT' | 
        'RESET_WORKFLOW' | 'CLEAR_ERROR' | 'UPDATE_RECEIPT';
  payload?: any;
}

const initialState: BettingWorkflowState = {
  step: 'idle',
  isLoading: false,
  error: null,
  planData: null,
  selectedMarket: DEFAULT_MARKET_ID,
  executeData: null,
  stakeAmount: BETTING_LIMITS.DEFAULT_STAKE.toString(),
  hedgeData: null,
  payoutData: null,
  recipientAddress: '',
  payoutAmount: '',
  receipt: null,
};

function bettingReducer(state: BettingWorkflowState, action: BettingAction): BettingWorkflowState {
  switch (action.type) {
    case 'SET_STEP':
      return {
        ...state,
        step: action.payload,
      };
      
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
      
    case 'SET_MARKET':
      return {
        ...state,
        selectedMarket: action.payload,
      };
      
    case 'SET_STAKE':
      return {
        ...state,
        stakeAmount: action.payload,
      };
      
    case 'SET_PLAN_DATA':
      return {
        ...state,
        planData: action.payload,
        step: 'executing',
      };
      
    case 'SET_EXECUTE_DATA':
      return {
        ...state,
        executeData: action.payload,
        step: 'hedging',
      };
      
    case 'SET_HEDGE_DATA':
      return {
        ...state,
        hedgeData: action.payload,
        step: 'payout',
      };
      
    case 'SET_PAYOUT_DATA':
      return {
        ...state,
        payoutData: action.payload,
        step: 'completed',
      };
      
    case 'SET_RECIPIENT':
      return {
        ...state,
        recipientAddress: action.payload,
      };
      
    case 'SET_PAYOUT_AMOUNT':
      return {
        ...state,
        payoutAmount: action.payload,
      };
      
    case 'UPDATE_RECEIPT':
      return {
        ...state,
        receipt: action.payload,
      };
      
    case 'RESET_WORKFLOW':
      return {
        ...initialState,
        selectedMarket: state.selectedMarket, // Keep selected market
        stakeAmount: state.stakeAmount, // Keep stake amount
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
// BETTING CONTEXT
// =============================================================================

interface BettingContextType extends BettingWorkflowState {
  // Market and setup actions
  setSelectedMarket: (marketId: string) => void;
  setStakeAmount: (amount: string) => void;
  setRecipientAddress: (address: string) => void;
  setPayoutAmount: (amount: string) => void;
  
  // Workflow actions
  executePlan: () => Promise<void>;
  executeBet: () => Promise<void>;
  executeHedge: () => Promise<void>;
  executePayout: () => Promise<void>;
  
  // Utility actions
  resetWorkflow: () => void;
  clearError: () => void;
  generateReceipt: () => Receipt | null;
  exportReceipt: () => void;
  copyDemoProof: () => void;
}

const BettingContext = createContext<BettingContextType | undefined>(undefined);

// =============================================================================
// BETTING PROVIDER
// =============================================================================

interface BettingProviderProps {
  children: ReactNode;
}

export function BettingProvider({ children }: BettingProviderProps) {
  const [state, dispatch] = useReducer(bettingReducer, initialState);
  const { address, isConnected } = useWallet();

  // =============================================================================
  // WORKFLOW ACTIONS
  // =============================================================================

  const executePlan = useCallback(async () => {
    if (!isConnected) {
      dispatch({ type: 'SET_ERROR', payload: ERROR_MESSAGES.WALLET_NOT_CONNECTED });
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_STEP', payload: 'planning' });
    
    try {
      const planResponse = await apiClient.getPlan({ marketId: state.selectedMarket });
      
      dispatch({ type: 'SET_PLAN_DATA', payload: planResponse });
      console.log('Plan executed successfully:', planResponse);
      
    } catch (error) {
      console.error('Failed to execute plan:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to fetch betting plan' });
      dispatch({ type: 'SET_STEP', payload: 'idle' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [isConnected, state.selectedMarket]);

  const executeBet = useCallback(async () => {
    if (!isConnected || !state.planData) {
      dispatch({ type: 'SET_ERROR', payload: ERROR_MESSAGES.WALLET_NOT_CONNECTED });
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_STEP', payload: 'executing' });
    
    try {
      const executeResponse = await apiClient.executeBet({
        marketId: state.selectedMarket,
        stake: state.stakeAmount,
      });
      
      dispatch({ type: 'SET_EXECUTE_DATA', payload: executeResponse });
      console.log(SUCCESS_MESSAGES.BET_EXECUTED, executeResponse);
      
    } catch (error) {
      console.error('Failed to execute bet:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to execute bet' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [isConnected, state.planData, state.selectedMarket, state.stakeAmount]);

  const executeHedge = useCallback(async () => {
    if (!isConnected || !state.executeData) {
      dispatch({ type: 'SET_ERROR', payload: 'Cannot execute hedge without bet data' });
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_STEP', payload: 'hedging' });
    
    try {
      const planId = `plan-${state.selectedMarket}-${Date.now()}`;
      const hedgeResponse = await apiClient.executeHedge({ planId });
      
      dispatch({ type: 'SET_HEDGE_DATA', payload: hedgeResponse });
      console.log(SUCCESS_MESSAGES.HEDGE_COMPLETED, hedgeResponse);
      
    } catch (error) {
      console.error('Failed to execute hedge:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to execute hedge strategy' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [isConnected, state.executeData, state.selectedMarket]);

  const executePayout = useCallback(async () => {
    if (!isConnected || !state.hedgeData) {
      dispatch({ type: 'SET_ERROR', payload: 'Cannot execute payout without hedge data' });
      return;
    }

    const recipient = state.recipientAddress || address;
    const amount = state.payoutAmount || (parseFloat(state.stakeAmount) * 1.5).toString(); // 50% profit
    
    if (!recipient) {
      dispatch({ type: 'SET_ERROR', payload: ERROR_MESSAGES.INVALID_ADDRESS });
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_STEP', payload: 'payout' });
    
    try {
      const payoutResponse = await apiClient.requestPayout({
        to: recipient,
        amount,
        dstChain: 'B', // Payout to Base Sepolia
      });
      
      dispatch({ type: 'SET_PAYOUT_DATA', payload: payoutResponse });
      console.log(SUCCESS_MESSAGES.PAYOUT_INITIATED, payoutResponse);
      
      // Generate final receipt
      const receipt = generateCompleteReceipt(
        address!,
        state.selectedMarket,
        state.stakeAmount,
        state.planData!,
        state.executeData!,
        state.hedgeData!,
        payoutResponse
      );
      
      dispatch({ type: 'UPDATE_RECEIPT', payload: receipt });
      
    } catch (error) {
      console.error('Failed to execute payout:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to execute payout' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [isConnected, state.hedgeData, state.recipientAddress, state.payoutAmount, address, state.stakeAmount, state.selectedMarket, state.planData, state.executeData]);

  // =============================================================================
  // UTILITY ACTIONS
  // =============================================================================

  const setSelectedMarket = useCallback((marketId: string) => {
    dispatch({ type: 'SET_MARKET', payload: marketId });
  }, []);

  const setStakeAmount = useCallback((amount: string) => {
    dispatch({ type: 'SET_STAKE', payload: amount });
  }, []);

  const setRecipientAddress = useCallback((address: string) => {
    dispatch({ type: 'SET_RECIPIENT', payload: address });
  }, []);

  const setPayoutAmount = useCallback((amount: string) => {
    dispatch({ type: 'SET_PAYOUT_AMOUNT', payload: amount });
  }, []);

  const resetWorkflow = useCallback(() => {
    dispatch({ type: 'RESET_WORKFLOW' });
  }, []);

  const clearError = useCallback(() => {
    dispatch({ type: 'CLEAR_ERROR' });
  }, []);

  const generateReceipt = useCallback((): Receipt | null => {
    if (!address || !state.planData) return null;
    
    return generateCompleteReceipt(
      address,
      state.selectedMarket,
      state.stakeAmount,
      state.planData,
      state.executeData,
      state.hedgeData,
      state.payoutData
    );
  }, [address, state]);

  const exportReceipt = useCallback(() => {
    const receipt = generateReceipt();
    if (!receipt) return;
    
    const dataStr = JSON.stringify(receipt, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `betting-receipt-${receipt.marketId}-${Date.now()}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
    console.log('Receipt exported successfully');
  }, [generateReceipt]);

  const copyDemoProof = useCallback(() => {
    const receipt = generateReceipt();
    if (!receipt) return;
    
    const proof = {
      demo: 'WagerKit - Omnichain Betting Platform',
      timestamp: new Date().toISOString(),
      workflow: 'Complete betting journey with LayerZero + CCIP',
      transactions: {
        bet: receipt.txA,
        lzMessage: receipt.lzMsgIdA,
        hedge: receipt.txB,
        confirm: receipt.confirmTxA,
        ccipSend: receipt.ccipTxA,
        ccipReceive: receipt.ccipRxB,
      },
      x402Charges: receipt.ledger,
      totalCost: receipt.ledger.reduce((sum, entry) => sum + entry.amountUsd, 0),
      marketId: receipt.marketId,
      stake: receipt.stake,
      expectedValue: receipt.ev,
    };
    
    navigator.clipboard.writeText(JSON.stringify(proof, null, 2));
    console.log(SUCCESS_MESSAGES.PROOF_GENERATED);
  }, [generateReceipt]);

  // =============================================================================
  // CONTEXT VALUE
  // =============================================================================

  const contextValue: BettingContextType = {
    ...state,
    setSelectedMarket,
    setStakeAmount,
    setRecipientAddress,
    setPayoutAmount,
    executePlan,
    executeBet,
    executeHedge,
    executePayout,
    resetWorkflow,
    clearError,
    generateReceipt,
    exportReceipt,
    copyDemoProof,
  };

  return (
    <BettingContext.Provider value={contextValue}>
      {children}
    </BettingContext.Provider>
  );
}

// =============================================================================
// BETTING HOOK
// =============================================================================

export function useBetting(): BettingContextType {
  const context = useContext(BettingContext);
  
  if (context === undefined) {
    throw new Error('useBetting must be used within a BettingProvider');
  }
  
  return context;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

function generateCompleteReceipt(
  walletAddress: string,
  marketId: string,
  stake: string,
  planData: PlanResponse,
  executeData?: ExecuteResponse | null,
  hedgeData?: HedgeResponse | null,
  payoutData?: PayoutResponse | null
): Receipt {
  const ledger: LedgerEntry[] = [];
  
  // Add x402 charges from execute step
  if (executeData) {
    executeData.x402.forEach((charge, index) => {
      ledger.push({
        action: charge.action as any,
        amountUsd: charge.amountUsd,
        ts: new Date().toISOString(),
        note: charge.description,
      });
    });
  }

  return {
    wallet: walletAddress,
    chainA: 'Sepolia',
    chainB: 'Base Sepolia', 
    marketId,
    stake,
    ev: planData.estimatedEV,
    txA: executeData?.txA,
    lzMsgIdA: hedgeData?.lzMsgIdA,
    txB: hedgeData?.txB,
    confirmTxA: hedgeData?.confirmTxA,
    ccipTxA: payoutData?.ccipTxA,
    ccipRxB: payoutData?.ccipRxB,
    ledger,
    createdAt: new Date().toISOString(),
  };
}

// =============================================================================
// UTILITY HOOKS
// =============================================================================

/**
 * Hook for workflow progress tracking
 */
export function useBettingProgress() {
  const { step, isLoading, error } = useBetting();
  
  const steps = [
    { key: 'idle', label: 'Setup', completed: step !== 'idle' },
    { key: 'planning', label: 'Plan', completed: ['executing', 'hedging', 'payout', 'completed'].includes(step) },
    { key: 'executing', label: 'Execute', completed: ['hedging', 'payout', 'completed'].includes(step) },
    { key: 'hedging', label: 'Hedge', completed: ['payout', 'completed'].includes(step) },
    { key: 'payout', label: 'Payout', completed: step === 'completed' },
  ];
  
  const currentStepIndex = steps.findIndex(s => s.key === step);
  const progress = step === 'completed' ? 100 : Math.round((currentStepIndex / (steps.length - 1)) * 100);
  
  return {
    steps,
    currentStep: step,
    currentStepIndex,
    progress,
    isLoading,
    error,
  };
}

export default useBetting;