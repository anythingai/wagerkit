# Smart Contracts Integration Guide

## Overview

This document provides the integration details for the WagerKit Omnichain Betting Platform smart contracts layer. All contracts have been successfully compiled and are ready for deployment and Express agent service integration.

## Contract Addresses (To be populated after deployment)

### Chain A (Sepolia Testnet)
```bash
# Primary betting contracts
BET_EXECUTOR_ADDRESS_A=<TO_BE_DEPLOYED>
OAPP_A_ADDRESS=<TO_BE_DEPLOYED>
PAYOUT_MANAGER_ADDRESS_A=<TO_BE_DEPLOYED>
MOCK_TOKEN_ADDRESS_A=<TO_BE_DEPLOYED>

# Network configuration
LAYERZERO_ENDPOINT_SEPOLIA=0x6EDCE65403992e310A62460808c4b910D972f10f
CCIP_ROUTER_SEPOLIA=0x0BF3dE8c5D3e8A2B34D2BEeB17ABfCeBaf363A59
```

### Chain B (Base Sepolia Testnet)
```bash
# Hedge execution and payout contracts  
HEDGE_EXECUTOR_ADDRESS_B=<TO_BE_DEPLOYED>
OAPP_B_ADDRESS=<TO_BE_DEPLOYED>
RECIPIENT_VAULT_ADDRESS_B=<TO_BE_DEPLOYED>
MOCK_TOKEN_ADDRESS_B=<TO_BE_DEPLOYED>

# Network configuration
LAYERZERO_ENDPOINT_BASE_SEPOLIA=0x6EDCE65403992e310A62460808c4b910D972f10f
CCIP_ROUTER_BASE_SEPOLIA=0xD3b06cEbF099CE7DA4AcCf578aaebFDBd6e88a93
```

## Deployment Instructions

### Prerequisites
1. Configure RPC URLs in [`hardhat.config.ts`](hardhat.config.ts)
2. Set private keys in [`.env`](.env) file
3. Ensure sufficient ETH for gas on both networks
4. Ensure LINK tokens for CCIP operations

### Deploy to Chain A (Sepolia)
```bash
cd contracts
npx hardhat run scripts/deployA.ts --network sepolia
```

### Deploy to Chain B (Base Sepolia)  
```bash
cd contracts
npx hardhat run scripts/deployB.ts --network baseSepolia
```

### Run Demo Script
```bash
npx hardhat run scripts/demo.ts --network sepolia
```

## Contract Interfaces

### BetExecutor (Chain A)
**Primary betting contract for placing and managing bets**

#### Key Functions:
- [`placeBet(string betId, address token, uint256 amount, string market, uint8 position, address user)`](src/BetExecutor.sol:28)
- [`cancelBet(string betId)`](src/BetExecutor.sol:47) 
- [`emergencyWithdraw(address token)`](src/BetExecutor.sol:59)

#### Key Events:
- [`BetPlaced(string indexed betId, address indexed user, address token, uint256 amount, string market, uint8 position)`](src/BetExecutor.sol:12)
- [`BetCancelled(string indexed betId, address indexed user, uint256 refundAmount)`](src/BetExecutor.sol:13)

### OAppA (Chain A) 
**LayerZero cross-chain messaging for hedge coordination**

#### Key Functions:
- [`sendHedge(string betId, uint256 amount, string market, uint8 position)`](src/OAppA.sol:31)
- [`confirm(string betId, bool success)`](src/OAppA.sol:45)

#### Key Events:
- [`HedgeSent(string indexed betId, uint256 amount, string market, uint8 position)`](src/OAppA.sol:17)
- [`ConfirmationSent(string indexed betId, bool success)`](src/OAppA.sol:18)

### PayoutManager (Chain A)
**CCIP cross-chain payout coordination**

#### Key Functions:
- [`requestPayout(address recipient, uint256 amount, address token, uint64 destinationChainSelector)`](src/PayoutManager.sol:31)

#### Key Events:
- [`PayoutRequested(address indexed recipient, uint256 amount, address token, uint64 destinationChainSelector)`](src/PayoutManager.sol:16)

### HedgeExecutor (Chain B)
**Hedge execution on destination chain**

#### Key Functions:
- [`executeHedge(string betId, uint256 amount, string market, uint8 position, address user)`](src/HedgeExecutor.sol:32)
- [`authorize(address caller)`](src/HedgeExecutor.sol:46)

#### Key Events:
- [`HedgeExecuted(string indexed betId, address indexed user, uint256 amount, string market, uint8 position)`](src/HedgeExecutor.sol:13)

### OAppB (Chain B)
**LayerZero message receiver and hedge coordinator**

#### Key Functions: 
- [`setHedgeExecutor(address _hedgeExecutor)`](src/OAppB.sol:34)
- [`setSrcEid(uint32 _srcEid)`](src/OAppB.sol:38)

#### Key Events:
- [`MessageReceived(string indexed betId, uint256 amount, string market, uint8 position)`](src/OAppB.sol:18)

### RecipientVault (Chain B)
**CCIP payout receiver and distribution**

#### Key Functions:
- [`withdraw(address token, uint256 amount)`](src/RecipientVault.sol:42)

#### Key Events:
- [`PayoutDistributed(address indexed recipient, uint256 amount, address token)`](src/RecipientVault.sol:15)

## Express Agent Integration Points

### 1. Event Monitoring
The Express agent should monitor these key events:

**Chain A (Sepolia):**
- [`BetExecutor.BetPlaced`](src/BetExecutor.sol:12) - New bets placed by users
- [`OAppA.HedgeSent`](src/OAppA.sol:17) - Cross-chain hedge messages sent  
- [`PayoutManager.PayoutRequested`](src/PayoutManager.sol:16) - Cross-chain payouts initiated

**Chain B (Base Sepolia):**
- [`HedgeExecutor.HedgeExecuted`](src/HedgeExecutor.sol:13) - Hedge positions executed
- [`RecipientVault.PayoutDistributed`](src/RecipientVault.sol:15) - User payouts distributed

### 2. Contract Interactions
**Betting Flow:**
1. User places bet → [`BetExecutor.placeBet()`](src/BetExecutor.sol:28)
2. Agent triggers hedge → [`OAppA.sendHedge()`](src/OAppA.sol:31) 
3. Cross-chain execution → [`HedgeExecutor.executeHedge()`](src/HedgeExecutor.sol:32)
4. Settlement → [`PayoutManager.requestPayout()`](src/PayoutManager.sol:31)

**Error Handling:**
- [`BetExecutor.cancelBet()`](src/BetExecutor.sol:47) - For bet cancellations
- [`BetExecutor.emergencyWithdraw()`](src/BetExecutor.sol:59) - For emergency fund recovery

### 3. Token Standards
- All contracts use ERC20 tokens with 6 decimal places (USDC-like)
- [`MockERC20`](src/mocks/MockERC20.sol) provides testing tokens
- Production should integrate with actual USDC contracts

### 4. Cross-Chain Configuration
**LayerZero Endpoint IDs:**
- Sepolia: `40161`
- Base Sepolia: `40245`

**CCIP Chain Selectors:**
- Sepolia: TBD (configure in deployment)
- Base Sepolia: TBD (configure in deployment)

## Error Handling

### Common Error Codes
- `Insufficient balance` - User lacks token balance
- `Unauthorized` - Caller not authorized for function
- `Invalid bet ID` - Bet not found or already processed
- `Cross-chain failure` - LayerZero/CCIP message failed

### Emergency Procedures
1. **Pause Operations:** Owner can pause contracts during emergencies
2. **Emergency Withdrawal:** Users can withdraw funds via [`emergencyWithdraw()`](src/BetExecutor.sol:59)
3. **Contract Upgrades:** Implement via proxy pattern for future versions

## Gas Optimization

### Contract Sizes (All within 24KB limit)
- [`BetExecutor`](src/BetExecutor.sol): 2.833 KiB
- [`HedgeExecutor`](src/HedgeExecutor.sol): 4.315 KiB  
- [`OAppA`](src/OAppA.sol): 5.970 KiB
- [`OAppB`](src/OAppB.sol): 5.578 KiB
- [`PayoutManager`](src/PayoutManager.sol): 4.184 KiB
- [`RecipientVault`](src/RecipientVault.sol): 5.182 KiB

### Gas Usage Estimates
- Bet placement: ~100,000 gas
- Cross-chain hedge: ~150,000 gas + LayerZero fees
- Cross-chain payout: ~120,000 gas + CCIP fees

## Security Considerations

### Access Controls
- Owner-only functions protected via [`Ownable`](https://docs.openzeppelin.com/contracts/5.x/api/access#Ownable)
- Cross-chain message authentication via LayerZero peer verification
- CCIP message validation via Chainlink routers

### Audit Status
- Contracts use OpenZeppelin 5.0+ security-audited libraries
- Custom logic should undergo security audit before mainnet deployment
- Test coverage should be expanded before production use

## Next Steps

1. **Complete Testing:** Fix ethers compatibility issues and run full test suite
2. **Deploy Contracts:** Execute deployment scripts on testnets
3. **Agent Integration:** Integrate contract events and functions into Express service
4. **Security Audit:** Professional audit before mainnet deployment
5. **Mainnet Migration:** Deploy to production networks

## Support

For technical questions or integration support:
- Review contract source code in [`contracts/src/`](src/)
- Check deployment scripts in [`contracts/scripts/`](scripts/) 
- Refer to Hardhat configuration in [`hardhat.config.ts`](hardhat.config.ts)