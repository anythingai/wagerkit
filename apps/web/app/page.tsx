'use client';

import React from 'react';
import { WalletProvider } from '@/hooks/useWallet';
import { BettingProvider } from '@/hooks/useBetting';
import WalletHeader from '@/components/WalletHeader';
import BettingPanel from '@/components/BettingPanel';
import Ledger from '@/components/Ledger';
import Receipts from '@/components/Receipts';

export default function HomePage() {
  return (
    <WalletProvider>
      <BettingProvider>
        <div className="min-h-screen bg-gray-50">
          {/* Header */}
          <WalletHeader />
          
          {/* Main Content */}
          <main className="max-w-7xl mx-auto px-6 py-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Left Column */}
              <div className="space-y-8">
                {/* Betting Panel */}
                <BettingPanel />
                
                {/* x402 Ledger */}
                <div className="lg:hidden">
                  <Ledger />
                </div>
              </div>
              
              {/* Right Column */}
              <div className="space-y-8">
                {/* x402 Ledger - Desktop */}
                <div className="hidden lg:block">
                  <Ledger />
                </div>
                
                {/* Transaction Receipts */}
                <Receipts />
              </div>
            </div>
          </main>
          
          {/* Footer */}
          <footer className="bg-white border-t border-gray-200 mt-12">
            <div className="max-w-7xl mx-auto px-6 py-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* About */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">
                    About
                  </h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <p>
                      Omnichain betting platform built for ETH Global hackathon.
                    </p>
                    <p>
                      Demonstrates LayerZero, Chainlink CCIP, and Coinbase CDP integration.
                    </p>
                  </div>
                </div>
                
                {/* Technology Stack */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">
                    Technology
                  </h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
                      <span>LayerZero V2</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-success-500 rounded-full"></div>
                      <span>Chainlink CCIP</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-warning-500 rounded-full"></div>
                      <span>Coinbase CDP</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                      <span>x402 Protocol</span>
                    </div>
                  </div>
                </div>
                
                {/* Links */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">
                    Resources
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div>
                      <a
                        href="https://sepolia.etherscan.io"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-600 hover:text-primary-700"
                      >
                        Sepolia Explorer
                      </a>
                    </div>
                    <div>
                      <a
                        href="https://base-sepolia.blockscout.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-success-600 hover:text-success-700"
                      >
                        Base Sepolia Explorer
                      </a>
                    </div>
                    <div>
                      <a
                        href="https://sepoliafaucet.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-warning-600 hover:text-warning-700"
                      >
                        Testnet Faucet
                      </a>
                    </div>
                    <div>
                      <a
                        href="https://docs.layerzero.network"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:text-indigo-700"
                      >
                        LayerZero Docs
                      </a>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Bottom Bar */}
              <div className="mt-8 pt-8 border-t border-gray-200">
                <div className="flex flex-col md:flex-row items-center justify-between">
                  <div className="flex items-center space-x-2 text-sm text-gray-500">
                    <span>Built with</span>
                    <span className="text-red-500">♥</span>
                    <span>by Anything.ai</span>
                  </div>
                  <div className="mt-4 md:mt-0 text-sm text-gray-400">
                    Demo only • Not for production use
                  </div>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </BettingProvider>
    </WalletProvider>
  );
}