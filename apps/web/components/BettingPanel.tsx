'use client';

import React from 'react';
import { useBetting, useBettingProgress } from '@/hooks/useBetting';
import { useWallet } from '@/hooks/useWallet';
import { BETTING_LIMITS, DEFAULT_MARKETS } from '@/lib/constants';
import LoadingSpinner from './LoadingSpinner';
import { clsx } from 'clsx';

export function BettingPanel() {
  const {
    selectedMarket,
    stakeAmount,
    recipientAddress,
    payoutAmount,
    planData,
    executeData,
    hedgeData,
    step,
    isLoading,
    error,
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
  } = useBetting();

  const { isConnected, address } = useWallet();
  const { steps, progress } = useBettingProgress();

  // Handle input changes
  const handleStakeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value === '' || /^\d+(\.\d{0,2})?$/.test(value)) {
      setStakeAmount(value);
    }
  };

  const handlePayoutAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value === '' || /^\d+(\.\d{0,2})?$/.test(value)) {
      setPayoutAmount(value);
    }
  };

  const handleRecipientChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRecipientAddress(e.target.value);
  };

  // Get market info
  const selectedMarketInfo = DEFAULT_MARKETS.find(m => m.id === selectedMarket);

  return (
    <div className="card">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900">Betting Control Panel</h2>
        {step !== 'idle' && (
          <button
            onClick={resetWorkflow}
            className="btn-ghost text-sm"
            disabled={isLoading}
          >
            Reset
          </button>
        )}
      </div>

      {/* Progress Bar */}
      {step !== 'idle' && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Workflow Progress</span>
            <span className="text-sm text-gray-500">{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-primary-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between mt-2 text-xs text-gray-500">
            {steps.map((stepItem) => (
              <div
                key={stepItem.key}
                className={clsx(
                  'flex items-center space-x-1',
                  stepItem.completed ? 'text-primary-600' : 'text-gray-400'
                )}
              >
                <div
                  className={clsx(
                    'w-2 h-2 rounded-full',
                    stepItem.completed ? 'bg-primary-600' : 'bg-gray-300'
                  )}
                />
                <span>{stepItem.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-6 bg-error-50 border border-error-200 rounded-md px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <svg className="w-5 h-5 text-error-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <span className="text-sm text-error-700">{error}</span>
            </div>
            <button
              onClick={clearError}
              className="text-error-400 hover:text-error-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Market Selection */}
      <div className="mb-6">
        <label className="label">Select Market</label>
        <select
          value={selectedMarket}
          onChange={(e) => setSelectedMarket(e.target.value)}
          className="input"
          disabled={step !== 'idle'}
        >
          {DEFAULT_MARKETS.map((market) => (
            <option key={market.id} value={market.id}>
              {market.name} - {market.description}
            </option>
          ))}
        </select>
        {selectedMarketInfo && (
          <p className="mt-1 text-sm text-gray-500">
            Category: {selectedMarketInfo.category} • Status: {selectedMarketInfo.isActive ? 'Active' : 'Inactive'}
          </p>
        )}
      </div>

      {/* Stake Amount */}
      <div className="mb-6">
        <label className="label">Stake Amount (USD)</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <span className="text-gray-500 sm:text-sm">$</span>
          </div>
          <input
            type="text"
            value={stakeAmount}
            onChange={handleStakeChange}
            className="input pl-8"
            placeholder="25.00"
            disabled={step !== 'idle'}
          />
        </div>
        <div className="mt-2 flex space-x-2">
          {BETTING_LIMITS.STAKE_INCREMENTS.map((amount) => (
            <button
              key={amount}
              onClick={() => setStakeAmount(amount.toString())}
              className="btn-ghost text-xs"
              disabled={step !== 'idle'}
            >
              ${amount}
            </button>
          ))}
        </div>
        <p className="mt-1 text-sm text-gray-500">
          Min: ${BETTING_LIMITS.MIN_STAKE} • Max: ${BETTING_LIMITS.MAX_STAKE.toLocaleString()}
        </p>
      </div>

      {/* Plan Data Display */}
      {planData && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <h3 className="font-medium text-gray-900 mb-2">Betting Plan</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Market:</span>
              <span className="ml-2 font-medium">{planData.odds.marketId}</span>
            </div>
            <div>
              <span className="text-gray-500">Expected Value:</span>
              <span className={clsx(
                'ml-2 font-medium',
                planData.estimatedEV > 0 ? 'text-success-600' : 'text-error-600'
              )}>
                {(planData.estimatedEV * 100).toFixed(2)}%
              </span>
            </div>
            <div>
              <span className="text-gray-500">Home Odds:</span>
              <span className="ml-2 font-medium">{planData.odds.homeOdds}</span>
            </div>
            <div>
              <span className="text-gray-500">Away Odds:</span>
              <span className="ml-2 font-medium">{planData.odds.awayOdds}</span>
            </div>
            {planData.odds.drawOdds && (
              <div>
                <span className="text-gray-500">Draw Odds:</span>
                <span className="ml-2 font-medium">{planData.odds.drawOdds}</span>
              </div>
            )}
            <div>
              <span className="text-gray-500">Route Confidence:</span>
              <span className="ml-2 font-medium">{(planData.route.confidence * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Payout Configuration */}
      {step === 'payout' && (
        <div className="mb-6 space-y-4">
          <div>
            <label className="label">Recipient Address (optional)</label>
            <input
              type="text"
              value={recipientAddress}
              onChange={handleRecipientChange}
              className="input"
              placeholder={address || '0x...'}
            />
            <p className="mt-1 text-sm text-gray-500">
              Leave empty to use your connected wallet address
            </p>
          </div>
          <div>
            <label className="label">Payout Amount (USD)</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-500 sm:text-sm">$</span>
              </div>
              <input
                type="text"
                value={payoutAmount}
                onChange={handlePayoutAmountChange}
                className="input pl-8"
                placeholder={(parseFloat(stakeAmount) * 1.5).toString()}
              />
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Suggested: ${(parseFloat(stakeAmount) * 1.5).toFixed(2)} (50% profit)
            </p>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-3">
        {/* Plan Button */}
        {step === 'idle' && (
          <button
            onClick={executePlan}
            disabled={!isConnected || isLoading}
            className={clsx(
              'w-full btn-primary',
              (!isConnected || isLoading) && 'opacity-50 cursor-not-allowed'
            )}
          >
            {isLoading ? (
              <div className="flex items-center justify-center space-x-2">
                <LoadingSpinner size="sm" />
                <span>Generating Plan...</span>
              </div>
            ) : (
              'Plan Strategy'
            )}
          </button>
        )}

        {/* Execute Button */}
        {step === 'executing' && planData && (
          <button
            onClick={executeBet}
            disabled={isLoading}
            className={clsx(
              'w-full btn-success',
              isLoading && 'opacity-50 cursor-not-allowed'
            )}
          >
            {isLoading ? (
              <div className="flex items-center justify-center space-x-2">
                <LoadingSpinner size="sm" />
                <span>Executing Bet...</span>
              </div>
            ) : (
              'Execute Bet'
            )}
          </button>
        )}

        {/* Hedge Button */}
        {step === 'hedging' && executeData && (
          <button
            onClick={executeHedge}
            disabled={isLoading}
            className={clsx(
              'w-full btn-warning',
              isLoading && 'opacity-50 cursor-not-allowed'
            )}
          >
            {isLoading ? (
              <div className="flex items-center justify-center space-x-2">
                <LoadingSpinner size="sm" />
                <span>Executing Hedge...</span>
              </div>
            ) : (
              'Execute Hedge'
            )}
          </button>
        )}

        {/* Payout Button */}
        {step === 'payout' && hedgeData && (
          <button
            onClick={executePayout}
            disabled={isLoading}
            className={clsx(
              'w-full btn-primary',
              isLoading && 'opacity-50 cursor-not-allowed'
            )}
          >
            {isLoading ? (
              <div className="flex items-center justify-center space-x-2">
                <LoadingSpinner size="sm" />
                <span>Processing Payout...</span>
              </div>
            ) : (
              'Execute Payout'
            )}
          </button>
        )}

        {/* Completed State */}
        {step === 'completed' && (
          <div className="text-center py-4">
            <div className="w-12 h-12 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">Workflow Complete!</h3>
            <p className="text-sm text-gray-500 mb-4">
              All transactions have been executed successfully.
            </p>
            <button
              onClick={resetWorkflow}
              className="btn-secondary"
            >
              Start New Bet
            </button>
          </div>
        )}

        {/* Connection Required */}
        {!isConnected && (
          <div className="text-center py-4 text-gray-500">
            <p className="text-sm">Please connect your wallet to start betting</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default BettingPanel;