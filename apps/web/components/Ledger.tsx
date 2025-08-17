'use client';

import React from 'react';
import { useBetting } from '@/hooks/useBetting';
import { LedgerEntry } from '@/lib/types';

export function Ledger() {
  const { executeData, receipt } = useBetting();

  // Get x402 charges from execute data and receipt
  const charges: LedgerEntry[] = React.useMemo(() => {
    const allCharges: LedgerEntry[] = [];
    
    // Add charges from execute step
    if (executeData?.x402) {
      executeData.x402.forEach(charge => {
        allCharges.push({
          action: charge.action as LedgerEntry['action'],
          amountUsd: charge.amountUsd,
          ts: new Date().toISOString(),
          note: charge.description,
        });
      });
    }
    
    // Add charges from receipt if available
    if (receipt?.ledger) {
      allCharges.push(...receipt.ledger);
    }
    
    return allCharges;
  }, [executeData, receipt]);

  const totalCost = charges.reduce((sum, charge) => sum + charge.amountUsd, 0);

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'fetchOdds':
        return (
          <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        );
      case 'computeRoute':
        return (
          <svg className="w-4 h-4 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
        );
      case 'executeBet':
      case 'placeBet':
        return (
          <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
          </svg>
        );
      case 'hedge':
      case 'sendHedge':
        return (
          <svg className="w-4 h-4 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        );
      case 'payout':
      case 'requestPayout':
        return (
          <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
          </svg>
        );
      default:
        return (
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  const formatAction = (action: string) => {
    const actionMap: Record<string, string> = {
      fetchOdds: 'Fetch Odds',
      computeRoute: 'Compute Route',
      executeBet: 'Execute Bet',
      placeBet: 'Place Bet',
      hedge: 'Send Hedge',
      sendHedge: 'Send Hedge',
      payout: 'Request Payout',
      requestPayout: 'Request Payout',
      calculateEV: 'Calculate EV',
      validateTransaction: 'Validate Transaction',
    };
    return actionMap[action] || action.charAt(0).toUpperCase() + action.slice(1);
  };

  return (
    <div className="card">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">x402 Metering Ledger</h2>
          <p className="text-sm text-gray-500">Micro-payment charges for API usage</p>
        </div>
        {totalCost > 0 && (
          <div className="text-right">
            <div className="text-2xl font-bold text-gray-900">${totalCost.toFixed(4)}</div>
            <div className="text-sm text-gray-500">Total Charges</div>
          </div>
        )}
      </div>

      {/* Ledger Table */}
      {charges.length > 0 ? (
        <div className="overflow-hidden">
          <table className="ledger-table">
            <thead>
              <tr>
                <th className="ledger-header">Action</th>
                <th className="ledger-header">Cost (USD)</th>
                <th className="ledger-header">Time</th>
                <th className="ledger-header">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {charges.map((charge, index) => (
                <tr key={index} className="hover:bg-gray-50 transition-colors">
                  <td className="ledger-cell">
                    <div className="flex items-center space-x-3">
                      {getActionIcon(charge.action)}
                      <span className="font-medium text-gray-900">
                        {formatAction(charge.action)}
                      </span>
                    </div>
                  </td>
                  <td className="ledger-cell">
                    <span className="font-mono text-sm text-gray-900">
                      ${charge.amountUsd.toFixed(4)}
                    </span>
                  </td>
                  <td className="ledger-cell">
                    <span className="text-sm text-gray-500">
                      {new Date(charge.ts).toLocaleTimeString()}
                    </span>
                  </td>
                  <td className="ledger-cell">
                    {charge.note ? (
                      <span className="text-sm text-gray-600">{charge.note}</span>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Summary */}
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="text-sm text-gray-600">
                  <span className="font-medium">{charges.length}</span> operations
                </div>
                <div className="text-sm text-gray-600">
                  Avg: <span className="font-medium">${(totalCost / charges.length).toFixed(4)}</span>
                </div>
              </div>
              <div className="text-lg font-bold text-gray-900">
                Total: ${totalCost.toFixed(4)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-12">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Charges Yet</h3>
          <p className="text-gray-500 mb-4">
            x402 charges will appear here when you start using the betting system.
          </p>
          <div className="text-sm text-gray-400">
            <p>Typical charges:</p>
            <div className="mt-2 space-y-1">
              <div>• Fetch Odds: $0.01</div>
              <div>• Compute Route: $0.02</div>
              <div>• Execute Bet: $0.05</div>
              <div>• Send Hedge: $0.03</div>
              <div>• Request Payout: $0.02</div>
            </div>
          </div>
        </div>
      )}

      {/* x402 Info */}
      <div className="mt-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-2">
          <svg className="w-5 h-5 text-blue-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h4 className="text-sm font-medium text-blue-900">About x402 Metering</h4>
            <p className="text-sm text-blue-700 mt-1">
              x402 is a protocol for HTTP-based micropayments, allowing pay-per-request API usage. 
              Each action in the betting workflow incurs a small charge for processing and validation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Ledger;