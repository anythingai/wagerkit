'use client';

import React from 'react';
import { useBetting } from '@/hooks/useBetting';
import { CHAINS } from '@/lib/constants';
import { clsx } from 'clsx';

export function Receipts() {
  const {
    executeData,
    hedgeData,
    payoutData,
    exportReceipt,
    copyDemoProof,
    generateReceipt
  } = useBetting();

  // Generate transaction list from current state
  const transactions = React.useMemo(() => {
    const txs: Array<{
      id: string;
      type: string;
      hash: string;
      chain: 'A' | 'B';
      status: 'pending' | 'confirmed' | 'available';
      explorerUrl: string;
      description: string;
    }> = [];

    // Bet transaction on Chain A
    if (executeData?.txA) {
      txs.push({
        id: 'bet',
        type: 'Bet Transaction',
        hash: executeData.txA,
        chain: 'A',
        status: 'confirmed',
        explorerUrl: `${CHAINS.A.explorerUrl}/tx/${executeData.txA}`,
        description: 'Primary bet executed on Chain A',
      });
    }

    // LayerZero message ID (A→B)
    if (hedgeData?.lzMsgIdA) {
      txs.push({
        id: 'lz-message',
        type: 'LayerZero Message',
        hash: hedgeData.lzMsgIdA,
        chain: 'A',
        status: 'confirmed',
        explorerUrl: `${CHAINS.A.explorerUrl}/tx/${hedgeData.lzMsgIdA}`,
        description: 'Cross-chain hedge message sent via LayerZero',
      });
    }

    // Hedge transaction on Chain B
    if (hedgeData?.txB) {
      txs.push({
        id: 'hedge',
        type: 'Hedge Transaction',
        hash: hedgeData.txB,
        chain: 'B',
        status: 'confirmed',
        explorerUrl: `${CHAINS.B.explorerUrl}/tx/${hedgeData.txB}`,
        description: 'Hedge strategy executed on Chain B',
      });
    }

    // Confirmation transaction on Chain A
    if (hedgeData?.confirmTxA) {
      txs.push({
        id: 'confirm',
        type: 'Confirmation Transaction',
        hash: hedgeData.confirmTxA,
        chain: 'A',
        status: 'confirmed',
        explorerUrl: `${CHAINS.A.explorerUrl}/tx/${hedgeData.confirmTxA}`,
        description: 'Hedge confirmation received on Chain A',
      });
    }

    // CCIP send transaction on Chain A
    if (payoutData?.ccipTxA) {
      txs.push({
        id: 'ccip-send',
        type: 'CCIP Send Transaction',
        hash: payoutData.ccipTxA,
        chain: 'A',
        status: 'confirmed',
        explorerUrl: `${CHAINS.A.explorerUrl}/tx/${payoutData.ccipTxA}`,
        description: 'Cross-chain payout initiated via CCIP',
      });
    }

    // CCIP receive transaction on Chain B
    if (payoutData?.ccipRxB) {
      txs.push({
        id: 'ccip-receive',
        type: 'CCIP Receive Transaction', 
        hash: payoutData.ccipRxB,
        chain: 'B',
        status: 'confirmed',
        explorerUrl: `${CHAINS.B.explorerUrl}/tx/${payoutData.ccipRxB}`,
        description: 'Cross-chain payout delivered on Chain B',
      });
    }

    return txs;
  }, [executeData, hedgeData, payoutData]);

  const getChainBadge = (chain: 'A' | 'B') => {
    const chainInfo = chain === 'A' ? CHAINS.A : CHAINS.B;
    const colorClass = chain === 'A' ? 'bg-primary-100 text-primary-800' : 'bg-success-100 text-success-800';
    
    return (
      <span className={clsx('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', colorClass)}>
        {chainInfo.shortName}
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
        return <span className="status-success">Confirmed</span>;
      case 'pending':
        return <span className="status-pending">Pending</span>;
      case 'available':
        return <span className="status-badge bg-blue-100 text-blue-800">Available</span>;
      default:
        return <span className="status-badge bg-gray-100 text-gray-800">Unknown</span>;
    }
  };

  const copyToClipboard = (text: string, description: string) => {
    navigator.clipboard.writeText(text);
    console.log(`Copied ${description} to clipboard`);
  };

  const handleExportReceipt = () => {
    exportReceipt();
  };

  const handleCopyProof = () => {
    copyDemoProof();
  };

  const currentReceipt = generateReceipt();

  return (
    <div className="card">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Transaction Receipts</h2>
          <p className="text-sm text-gray-500">All transaction hashes and cross-chain message IDs</p>
        </div>
        
        {/* Action Buttons */}
        <div className="flex items-center space-x-3">
          {transactions.length > 0 && (
            <>
              <button
                onClick={handleCopyProof}
                className="btn-secondary text-sm"
              >
                Copy Demo Proof
              </button>
              <button
                onClick={handleExportReceipt}
                className="btn-primary text-sm"
              >
                Download JSON
              </button>
            </>
          )}
        </div>
      </div>

      {/* Transactions List */}
      {transactions.length > 0 ? (
        <div className="space-y-4">
          {transactions.map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-2">
                  <h3 className="font-medium text-gray-900">{tx.type}</h3>
                  {getChainBadge(tx.chain)}
                  {getStatusBadge(tx.status)}
                </div>
                
                <div className="flex items-center space-x-2 mb-1">
                  <span className="transaction-hash">{tx.hash}</span>
                  <button
                    onClick={() => copyToClipboard(tx.hash, tx.type)}
                    className="text-gray-400 hover:text-gray-600"
                    title="Copy Hash"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  </button>
                </div>
                
                <p className="text-sm text-gray-600">{tx.description}</p>
              </div>
              
              <div className="flex items-center space-x-2">
                <a
                  href={tx.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost text-sm"
                >
                  View on Explorer
                </a>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-12">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Receipts Yet</h3>
          <p className="text-gray-500 mb-4">
            Transaction receipts will appear here as you execute the betting workflow.
          </p>
          <div className="text-sm text-gray-400">
            <p>Expected transactions:</p>
            <div className="mt-2 space-y-1">
              <div>• Bet Transaction (Chain A)</div>
              <div>• LayerZero Message ID (A→B)</div>
              <div>• Hedge Transaction (Chain B)</div>
              <div>• Confirmation (Chain A)</div>
              <div>• CCIP Send (Chain A)</div>
              <div>• CCIP Receive (Chain B)</div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Summary */}
      {currentReceipt && (
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start justify-between">
            <div>
              <h4 className="text-sm font-medium text-blue-900 mb-2">Receipt Summary</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-blue-600">Market:</span>
                  <span className="ml-2 font-medium text-blue-900">{currentReceipt.marketId}</span>
                </div>
                <div>
                  <span className="text-blue-600">Stake:</span>
                  <span className="ml-2 font-medium text-blue-900">${currentReceipt.stake}</span>
                </div>
                <div>
                  <span className="text-blue-600">Expected Value:</span>
                  <span className={clsx(
                    'ml-2 font-medium',
                    currentReceipt.ev > 0 ? 'text-green-700' : 'text-red-700'
                  )}>
                    {(currentReceipt.ev * 100).toFixed(2)}%
                  </span>
                </div>
                <div>
                  <span className="text-blue-600">Total x402:</span>
                  <span className="ml-2 font-medium text-blue-900">
                    ${currentReceipt.ledger.reduce((sum, entry) => sum + entry.amountUsd, 0).toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-blue-600">Created</div>
              <div className="text-sm font-medium text-blue-900">
                {new Date(currentReceipt.createdAt).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explorer Links Info */}
      {transactions.length > 0 && (
        <div className="mt-6 p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
                <span className="text-gray-600">Chain A:</span>
                <a 
                  href={CHAINS.A.explorerUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-primary-600 hover:text-primary-700"
                >
                  {CHAINS.A.name} Explorer
                </a>
              </div>
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-success-500 rounded-full"></div>
                <span className="text-gray-600">Chain B:</span>
                <a 
                  href={CHAINS.B.explorerUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-success-600 hover:text-success-700"
                >
                  {CHAINS.B.name} Explorer
                </a>
              </div>
            </div>
            <div className="text-xs text-gray-500">
              Click any transaction to view on blockchain explorer
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Receipts;