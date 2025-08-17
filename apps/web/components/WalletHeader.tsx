'use client';

import React from 'react';
import { useWallet, useWalletFunding } from '@/hooks/useWallet';
import { formatAddress, formatBalanceWithCurrency } from '@/lib/wallet';
import { CHAINS } from '@/lib/constants';
import LoadingSpinner from './LoadingSpinner';
import { clsx } from 'clsx';

export function WalletHeader() {
  const { 
    address, 
    balances, 
    isConnected, 
    isLoading, 
    error, 
    connectWallet, 
    disconnectWallet,
    refreshBalance,
    clearError 
  } = useWallet();
  
  const { onrampUrl, faucetUrls } = useWalletFunding();

  const handleConnect = async () => {
    if (error) clearError();
    await connectWallet();
  };

  const handleRefresh = async () => {
    await refreshBalance();
  };

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        {/* Logo and Title */}
        <div className="flex items-center space-x-3">
          <div className="h-8 w-8 bg-gradient-to-r from-primary-500 to-primary-700 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">WK</span>
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">WagerKit</h1>
            <p className="text-sm text-gray-500">Omnichain betting with LayerZero & CCIP</p>
          </div>
        </div>

        {/* Wallet Section */}
        <div className="flex items-center space-x-4">
          {isConnected && address ? (
            <>
              {/* Wallet Info */}
              <div className="text-right">
                <div className="flex items-center space-x-2 mb-1">
                  <span className="text-sm font-medium text-gray-900">
                    {formatAddress(address)}
                  </span>
                  <button
                    onClick={handleRefresh}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                    title="Refresh Balance"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
                <div className="space-y-1">
                  <div className="text-sm text-gray-600">
                    {formatBalanceWithCurrency(balances.eth, 'ETH')}
                  </div>
                  <div className="text-sm text-gray-600">
                    {formatBalanceWithCurrency(balances.usdc, 'USDC')}
                  </div>
                </div>
              </div>

              {/* Faucet Links */}
              <div className="flex flex-col space-y-1">
                <a
                  href={faucetUrls.sepolia[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary-600 hover:text-primary-700 transition-colors"
                >
                  Sepolia Faucet
                </a>
                <a
                  href={faucetUrls.baseSepolia[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary-600 hover:text-primary-700 transition-colors"
                >
                  Base Faucet
                </a>
                <a
                  href={onrampUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-success-600 hover:text-success-700 transition-colors"
                >
                  Buy Crypto
                </a>
              </div>

              {/* Disconnect Button */}
              <button
                onClick={disconnectWallet}
                className="btn-ghost text-sm"
              >
                Disconnect
              </button>
            </>
          ) : (
            /* Connect Wallet */
            <div className="flex items-center space-x-3">
              {error && (
                <div className="text-sm text-error-600 max-w-xs">
                  {error}
                </div>
              )}
              
              <button
                onClick={handleConnect}
                disabled={isLoading}
                className={clsx(
                  'btn-primary',
                  isLoading && 'opacity-50 cursor-not-allowed'
                )}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <LoadingSpinner size="sm" />
                    <span>Connecting...</span>
                  </div>
                ) : (
                  'Connect Wallet'
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && isConnected && (
        <div className="max-w-7xl mx-auto mt-3">
          <div className="bg-error-50 border border-error-200 rounded-md px-4 py-2">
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
        </div>
      )}

      {/* Chain Info */}
      <div className="max-w-7xl mx-auto mt-3">
        <div className="flex items-center justify-center space-x-8 text-xs text-gray-500">
          <div className="flex items-center space-x-1">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span>Chain A: {CHAINS.A.name}</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-2 h-2 bg-success-500 rounded-full"></div>
            <span>Chain B: {CHAINS.B.name}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WalletHeader;