# WagerKit - Omnichain Betting Platform Frontend

Next.js + TypeScript web application providing the complete user experience for omnichain betting with LayerZero, Chainlink CCIP, and Coinbase CDP integration.

## 🚀 Features

### Complete User Journey

- **Fund & Plan**: Create embedded wallet → Fund from faucet → See odds, route, EV
- **Execute & Hedge**: Execute bet → LayerZero cross-chain hedge → Confirmation  
- **Payout & Proof**: CCIP cross-chain payout → Export receipts → Copy demo proof

### UI Components

- **Wallet Header**: Address display, balance, faucet links, connection management
- **Betting Panel**: Market selection, stake input, workflow controls with progress tracking
- **x402 Ledger**: Real-time micro-payment charges for API usage
- **Receipts Panel**: All transaction hashes with explorer links and export functionality

### Technology Integration

- **Coinbase CDP**: Embedded wallet creation and management (stub implementation)
- **Backend API**: Type-safe client with retry logic and error handling
- **State Management**: React Context + useReducer for wallet and betting workflows
- **Responsive Design**: Tailwind CSS with mobile-first approach

## 🛠️ Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS with custom design system
- **State**: React Context + useReducer pattern
- **HTTP Client**: Axios with interceptors
- **Icons**: Heroicons + Lucide React

## 📦 Installation

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.local.example .env.local

# Start development server
npm run dev
```

## 🔧 Environment Variables

```bash
# Backend API
NEXT_PUBLIC_AGENT_BASE_URL=http://localhost:3001

# Blockchain Explorers
NEXT_PUBLIC_CHAIN_A_EXPLORER=https://sepolia.etherscan.io
NEXT_PUBLIC_CHAIN_B_EXPLORER=https://base-sepolia.blockscout.com

# Coinbase CDP (Stub)
CDP_API_KEY=stub_for_dev
CDP_WALLET_SECRET=stub_for_dev

# Development
NEXT_PUBLIC_MOCK_MODE=true
```

## 🏗️ Project Structure

```
apps/web/
├── app/
│   ├── page.tsx                 # Main application page
│   ├── layout.tsx               # Root layout with providers
│   ├── globals.css              # Global styles + Tailwind
│   └── api/health/route.ts      # Health check endpoint
├── components/
│   ├── WalletHeader.tsx         # Wallet connection and status
│   ├── BettingPanel.tsx         # Main betting controls
│   ├── Ledger.tsx              # x402 charges display
│   ├── Receipts.tsx            # Transaction receipts
│   └── LoadingSpinner.tsx      # Loading component
├── hooks/
│   ├── useWallet.tsx           # Wallet state management
│   └── useBetting.tsx          # Betting workflow state
├── lib/
│   ├── api.ts                  # Backend API client
│   ├── types.ts                # TypeScript definitions
│   ├── constants.ts            # App constants
│   └── wallet.ts               # CDP wallet service
└── package.json
```

## 🎯 User Workflow

### 1. Wallet Connection

1. Click "Connect Wallet" in header
2. Mock wallet automatically created with test balances
3. Use faucet links to fund with testnet ETH/USDC

### 2. Betting Strategy

1. Select market from dropdown (default: match-001)
2. Set stake amount ($1-$10,000)
3. Click "Plan Strategy" to fetch odds and EV calculation
4. Review market odds, route confidence, and expected value

### 3. Execution Flow

1. **Execute Bet**: Places bet on Chain A, shows x402 charges
2. **Execute Hedge**: Sends LayerZero message A→B, executes hedge on Chain B
3. **Execute Payout**: CCIP cross-chain transfer to recipient
4. **Export Receipts**: Download JSON or copy demo proof

## 📊 State Management

### Wallet State (`useWallet`)

```typescript
interface WalletState {
  address: string | null;
  balances: { eth: string; usdc: string };
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
}
```

### Betting Workflow (`useBetting`)

```typescript
interface BettingWorkflowState {
  step: 'idle' | 'planning' | 'executing' | 'hedging' | 'payout' | 'completed';
  selectedMarket: string;
  stakeAmount: string;
  planData: PlanResponse | null;
  executeData: ExecuteResponse | null;
  hedgeData: HedgeResponse | null;
  payoutData: PayoutResponse | null;
  receipt: Receipt | null;
}
```

## 🔗 API Integration

### Backend Endpoints

- `GET /api/plan?marketId=string` - Get betting plan with odds and EV
- `POST /api/execute` - Execute bet with x402 metering
- `POST /api/hedge` - Execute LayerZero cross-chain hedge
- `POST /api/payout` - Execute CCIP cross-chain payout
- `GET /api/health` - Backend service health check

### Error Handling

- Automatic retry with exponential backoff
- User-friendly error messages
- Network connectivity detection
- Graceful degradation for API failures

## 🎨 Design System

### Colors

- **Primary**: Blue palette for main actions
- **Success**: Green for confirmations and positive states  
- **Warning**: Orange for pending/caution states
- **Error**: Red for failures and alerts

### Components

- **Buttons**: 6 variants (primary, secondary, success, warning, danger, ghost)
- **Cards**: Consistent padding and shadows
- **Status Badges**: Color-coded transaction states
- **Loading States**: Unified spinner component

## 🔍 Development

### Scripts

```bash
npm run dev          # Start development server (port 3000)
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # ESLint checking
npm run typecheck    # TypeScript checking
```

### Code Quality

- **TypeScript**: Strict mode enabled, no implicit any
- **ESLint**: Next.js recommended rules
- **Tailwind**: Consistent design system
- **Components**: Reusable, typed props

## 🧪 Testing the Workflow

### Complete E2E Test

1. Start backend agent: `cd ../agent && npm run dev` (port 3001)
2. Start frontend: `npm run dev` (port 3000)
3. Open <http://localhost:3000>
4. Follow user journey: Connect → Plan → Execute → Hedge → Payout

### Mock Data Verification

- Wallet addresses are deterministic
- Transaction hashes follow correct format
- x402 charges accumulate properly
- Receipt generation works end-to-end

## 🚀 Production Deployment

### Build Process

```bash
npm run build
npm run start
```

### Environment Setup

- Set `NEXT_PUBLIC_MOCK_MODE=false` for production
- Configure real CDP API keys
- Update backend URL for production agent service
- Set up proper CORS policies

## 🔧 Troubleshooting

### Common Issues

**TypeScript Errors**

```bash
npm run typecheck
# Fix type issues in components/hooks
```

**Styling Issues**

```bash
# Regenerate Tailwind classes
npm run build
```

**API Connection Issues**

- Check backend agent is running on port 3001
- Verify CORS configuration
- Check network connectivity

### Development Tips

- Use browser dev tools to inspect state
- Check Network tab for API calls
- Console logs show detailed workflow progress
- Use React DevTools for component debugging

## 📝 License

MIT License - see LICENSE file for details.

Built with ♥ by the Anything.ai for ETH Global hackathon.
