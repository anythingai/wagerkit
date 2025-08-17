# PRD: WagerKit Omnichain Betting Platform (Weekend MVP)

*Last updated: Aug 15, 2025*

## 0) One-liner & Goal

Betting platform + minimal web app that uses **Coinbase CDP (Embedded Wallet + Onramp + x402)** to fund and meter actions, executes a **primary bet on Chain A**, triggers a **LayerZero** cross-chain hedge (A→B→A confirm), and completes a **Chainlink CCIP** payout to the user—**with public tx proofs and an x402 ledger**.
**Delivery target:** MVP vertical slice in one weekend sprint (48–72h).

---

## 1) Objectives & Success Criteria

### Primary Objectives

* Ship a **demo-ready vertical slice** with at least **3 state-changing proofs** on testnets: bet (A), hedge (B + confirm A), payout (B).
* Showcase **sponsor-relevant integrations**: CDP (+x402), LayerZero, Chainlink CCIP.

### Success Metrics

* ✅ Demo flow completes end-to-end in ≤ 2 minutes with **0 build errors**.
* ✅ **Receipts tab** lists all tx hashes + x402 line items; “Copy Demo Proof” works.
* ✅ Clean repo with `pnpm typecheck`, `pnpm lint`, `pnpm test` all green.
* ✅ README allows judges to reproduce in <30 minutes.

---

## 2) Scope

### In-Scope (MVP vertical slice)

1. **Wallet + Onramp UX**: Embedded wallet address visible; faucet/onramp link; balance display.
2. **x402 metering**: Two paid actions (`fetchOdds`, `computeRoute`) with a visible per-action ledger.
3. **Primary Bet on Chain A**: `BetExecutor.placeBet` emits event; tx hash shown.
4. **LayerZero Hedge**: `OAppA.sendHedge` → `OAppB.executeHedge` → confirm back to `OAppA.confirm`; show LZ msg ID + txB + confirm tx.
5. **Chainlink CCIP Payout**: `PayoutManager.requestPayout` (A) → `RecipientVault.ccipReceive` (B); show send/receive tx hashes.
6. **Receipts Tab**: All tx refs + x402 items exportable as JSON.

### Out of Scope (MVP)

* Real sportsbook / exchange integrations; comprehensive risk engines; fiat KYC; custody; production monitoring.

---

## 3) Users & Personas

* **Judge/Demo User**: Wants to see credible onchain activity and clean UX fast.
* **Builder**: Needs minimal setup friction, clear envs, deterministic mocks.

---

## 4) User Journeys

1. **Fund & Plan**

* Open app → Create embedded wallet → Copy/fund from faucet → Balance visible
* Click **Plan** → See odds (mock), route, EV

2. **Execute & Hedge**

* Click **Execute** → x402 ledger shows ≥ 2 paid line items → txA (bet) appears
* Click **Hedge** → LZ message id, txB (hedge), confirmTxA render

3. **Payout & Proof**

* Click **Payout** → ccipTxA (send), ccipRxB (receive) show
* Receipts tab → Export JSON → Copy proof

---

## 5) Functional Requirements

### Web App (Next.js + TS)

* Create/display embedded wallet address and balance
* Buttons: **Plan**, **Execute**, **Hedge**, **Payout**
* Ledger component rendering x402 items
* Receipts view (all hashes & metadata) + “Copy Demo Proof” + “Download JSON”
* Simple, responsive UI (Tailwind), no auth

### Agent Service (Node/Express + TS)

* `GET /plan?marketId=` → `{ odds, route, estimatedEV }` (mock)
* `POST /execute` `{ marketId, stake }` → `{ x402:[], txA }`
* `POST /hedge` `{ planId }` → `{ lzMsgIdA, txB, confirmTxA }`
* `POST /payout` `{ to, amount, dstChain }` → `{ ccipTxA, ccipRxB }`

### Smart Contracts (Hardhat + TS)

* **Chain A**

  * `BetExecutor.placeBet(address asset, uint256 amount, bytes data)` → `BetPlaced`
  * `OAppA.sendHedge(bytes hedgeMsg)` → `HedgeRequested`
  * `OAppA.confirm(bytes data)` → `HedgeConfirmed`
  * `PayoutManager.requestPayout(address to, uint256 amount, uint64 dstSelector)` → emits/send via CCIP
* **Chain B**

  * `HedgeExecutor.executeHedge(bytes plan)` → `HedgePlaced`
  * `RecipientVault.ccipReceive(...)` → transfer to `to` → `PayoutDelivered`

---

## 6) Non-Functional Requirements

* **Reliability**: Happy-path demo reliable on common EVM testnets.
* **Performance**: Each API responds < 1s (excluding chain confirmation latency).
* **Security**: No secrets in repo; env-based config; type-safe stubs for SDKs.
* **DX**: Deterministic mocks; one-command workspace bootstrap; strict TS.

---

## 7) Architecture Overview

```
[Web (Next.js)] <--HTTP--> [Agent (Express)]
                              |
                              | ethers/SDK wrappers
                              v
                       [EVM Contracts]
           Chain A: BetExecutor, OAppA, PayoutManager
           Chain B: HedgeExecutor, OAppB (if needed), RecipientVault
```

* Light listener (Node) or simple client-side polling for receipts.
* All third-party SDK calls isolated behind typed services with mocks.

---

## 8) Key Integrations & Adapters

### Coinbase CDP

* **Embedded Wallet**: create/display; mock balance if needed until funded
* **Onramp**: link users to faucet/sandbox onramp page
* **x402**: two metered actions; stub if SDK uncertain (ledger still updates)

### LayerZero

* **OApp** A→B message for hedge; include lzRead/Composer or simple confirm pattern
* Return **LZ message ID**, **txB hash**, **confirm txA hash**

### Chainlink CCIP

* **Send (A)** via `PayoutManager` to B selector; **Receive (B)** at `RecipientVault`
* Return **sender** and **receiver** tx hashes

> If any SDK/config is unclear: implement **typed wrapper** + `TODO` and a **mock** that resolves predictable values so the app never blocks.

---

## 9) Data Models

```ts
// web/lib/types.ts
export type LedgerEntry = {
  action: 'fetchOdds'|'computeRoute'|'placeBet'|'hedge'|'payout';
  amountUsd: number;
  ts: string;
  note?: string;
};

export type Receipt = {
  wallet: string;
  chainA: string;
  chainB: string;
  marketId: string;
  stake: string;
  ev: number;
  txA?: string;           // bet hash on A
  lzMsgIdA?: string;      // LZ message id from A
  txB?: string;           // hedge hash on B
  confirmTxA?: string;    // confirmation hash on A
  ccipTxA?: string;       // CCIP send hash on A
  ccipRxB?: string;       // CCIP receive hash on B
  ledger: LedgerEntry[];
  createdAt: string;
};
```

**Mock odds fixture:**

```json
{
  "marketId":"match-001",
  "home":"Team A",
  "away":"Team B",
  "odds":{"home":1.85,"away":2.10,"draw":3.40},
  "timestamp":"2025-08-15T12:00:00Z"
}
```

---

## 10) API Contracts (Agent)

### GET `/plan`

**Query:** `marketId: string`
**200:**

```json
{ "odds": {...}, "route": {"chains":["A","B"], "hedge":"market-hedge-001"}, "estimatedEV": 0.07 }
```

### POST `/execute`

**Body:**

```json
{ "marketId":"match-001", "stake":"25" }
```

**200:**

```json
{ "x402":[{"action":"fetchOdds","amountUsd":0.01},{"action":"computeRoute","amountUsd":0.02}], "txA":"0x..." }
```

### POST `/hedge`

**Body:**

```json
{ "planId":"plan-001" }
```

**200:**

```json
{ "lzMsgIdA":"0x...", "txB":"0x...", "confirmTxA":"0x..." }
```

### POST `/payout`

**Body:**

```json
{ "to":"0xRecipient...", "amount":"5", "dstChain":"B" }
```

**200:**

```json
{ "ccipTxA":"0x...", "ccipRxB":"0x..." }
```

**Error shape (all endpoints):**

```json
{ "error":"string", "details":{ } }
```

---

## 11) Smart Contract Specs (Interfaces & Events)

```solidity
// Chain A
event BetPlaced(address indexed user, address asset, uint256 amount, bytes data, bytes32 ref);
event HedgeRequested(bytes32 indexed msgId, bytes payload);
event HedgeConfirmed(bytes32 indexed ref, bytes data);

interface IBetExecutor {
  function placeBet(address asset, uint256 amount, bytes calldata data) external returns (bytes32 ref);
}

interface IOAppA {
  function sendHedge(bytes calldata hedgeMsg) external returns (bytes32 msgId);
  function confirm(bytes calldata data) external;
}

event PayoutRequested(address indexed to, uint256 amount, uint64 dstSelector, bytes32 ref);

// Chain B
event HedgePlaced(bytes32 indexed ref, bytes plan);

interface IHedgeExecutor {
  function executeHedge(bytes calldata plan) external returns (bytes32 ref);
}

// CCIP
event PayoutDelivered(address indexed to, uint256 amount, bytes32 ref);
```

**Notes**

* Keep logic minimal; emit deterministic events; revert with clear reasons.
* Use OpenZeppelin where practical; keep dependencies lean.

---

## 12) Configuration & Environments

Create `.env` from `.env.example`:

```
# CDP / Wallet / x402
CDP_API_KEY=__FILL__
CDP_WALLET_SECRET=__FILL__
X402_API_KEY=__FILL__

# RPC endpoints
CHAIN_A_RPC=https://...
CHAIN_B_RPC=https://...

# LayerZero
LZ_ENDPOINT_A=0x...
LZ_ENDPOINT_B=0x...
LZ_EID_A=__selector__   # TODO replace
LZ_EID_B=__selector__   # TODO replace

# Chainlink CCIP
CCIP_ROUTER_A=0x...
CCIP_ROUTER_B=0x...
CCIP_CHAIN_SELECTOR_A=__selector__  # TODO replace
CCIP_CHAIN_SELECTOR_B=__selector__  # TODO replace

# Tokens
USDC_ADDRESS_A=0x...
USDC_ADDRESS_B=0x...

# Web/Agent
AGENT_BASE_URL=http://localhost:4000
NEXT_PUBLIC_CHAIN_A_EXPLORER=https://...
NEXT_PUBLIC_CHAIN_B_EXPLORER=https://...
```

> If a real value is unknown, leave a `TODO` in code and provide a **safe mock** path.

---

## 13) Repository Structure

```
wagerkit/
  README.md
  prd.md
  .env.example
  package.json
  pnpm-workspace.yaml
  .cursorrules

  apps/
    web/
      app/(routes)/page.tsx
      app/api/health/route.ts
      components/Ledger.tsx
      components/Receipts.tsx
      lib/api.ts
      lib/types.ts
      lib/format.ts
      public/
      tailwind.config.ts
      tsconfig.json
      package.json

    agent/
      src/index.ts
      src/routes/plan.ts
      src/routes/execute.ts
      src/routes/hedge.ts
      src/routes/payout.ts
      src/services/odds.ts
      src/services/x402.ts
      src/services/lz.ts
      src/services/ccip.ts
      src/services/wallet.ts
      src/types.ts
      test/*.spec.ts
      package.json

  contracts/
    hardhat.config.ts
    package.json
    scripts/deployA.ts
    scripts/deployB.ts
    scripts/demo.ts
    src/BetExecutor.sol
    src/HedgeExecutor.sol
    src/OAppA.sol
    src/OAppB.sol
    src/PayoutManager.sol
    src/RecipientVault.sol
    test/BetExecutor.t.sol
    test/HedgeExecutor.t.sol
```

---

## 14) Build, Run, Test Commands

```bash
# Root
pnpm i

# Contracts
pnpm -C contracts install
pnpm -C contracts build
pnpm -C contracts hardhat:test

# Agent service
pnpm -C apps/agent dev   # :4000

# Web app
pnpm -C apps/web dev     # :3000

# Quality gates (CI)
pnpm -C apps/web typecheck && pnpm -C apps/agent typecheck
pnpm -C apps/web lint && pnpm -C apps/agent lint
pnpm -C apps/agent test
```

---

## 15) UX Notes & Wireframe Sketches (text)

**Home**

* Header: Wallet Address · Balance · Faucet/Onramp link
* Card: Market selector (default `match-001`), buttons: **Plan**, **Execute**, **Hedge**, **Payout**
* Panel: **x402 Ledger** (table)
* Panel: **Receipts** (list of hashes with explorer links)
* CTA: **Copy Demo Proof** | **Download JSON**

**Receipts Item**

* Labels: Bet (txA), Hedge (lzMsgIdA, txB, confirmTxA), Payout (ccipTxA, ccipRxB)
* Each item clickable → opens explorer in new tab

---

## 16) Acceptance Criteria (must all pass)

* [ ] Creating a wallet shows address and initial 0 balance.
* [ ] Funding via onramp/faucet increments displayed balance.
* [ ] **Plan** returns mock odds + EV and renders in UI.
* [ ] **Execute**:

  * [ ] x402 ledger shows ≥ 2 line items (`fetchOdds`, `computeRoute`)
  * [ ] UI shows **tx hash on Chain A** (explorer link)
* [ ] **Hedge**:

  * [ ] Shows **LZ message ID**
  * [ ] Shows **tx hash on Chain B**
  * [ ] Shows **confirm tx on A**
* [ ] **Payout**:

  * [ ] Shows **CCIP sender** (A) and **receiver** (B) tx hashes
* [ ] **Receipts** tab lists all references and supports **Copy** + **Download JSON**
* [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` (web/agent/contracts) pass

---

## 17) Test Plan

### Unit (TypeScript)

* Odds parser & EV calculation
* x402 wrapper: records entries, totals USD, failure fallback
* API route validators (zod/type guards)

### Unit (Solidity)

* `BetExecutor`: emits `BetPlaced`, reverts on zero amount
* `HedgeExecutor`: emits `HedgePlaced`
* `PayoutManager`/`RecipientVault`: emits expected events; revert on zero address

### Integration

* `/execute` returns x402 entries + `txA`
* `/hedge` returns `lzMsgIdA`, `txB`, `confirmTxA`
* `/payout` returns `ccipTxA`, `ccipRxB`

### E2E (scripts/demo.ts)

* Sequence: Plan → Execute → Hedge → Payout
* Prints explorer links; writes `demo-receipt.json`

---

## 18) Risks & Mitigations

| Risk                        | Impact          | Mitigation                                                         |
| --------------------------- | --------------- | ------------------------------------------------------------------ |
| SDK import/behavior unknown | Build breaks    | Typed wrappers + TODOs + mocks; keep app running                   |
| Cross-chain timing          | Demo blocks     | Use pre-funded test wallets; poll & backoff; show “pending” badges |
| Gas/faucet outages          | Demo stalls     | Provide multiple faucet links; minimal gas; cap stake              |
| Time overrun                | Incomplete demo | Ship vertical slice first; UI polish last                          |

---

## 19) Security & Privacy

* No private keys in repo; use env vars
* Non-custodial; testnets only
* Input validation on all API bodies; rate-limit agent endpoints
* Clear disclaimers: “Demo—no real betting/odds”

---

## 20) Observability

* Agent logs: endpoint, params (redacted), returned refs (tx hashes, msg IDs)
* Optional: simple in-memory log viewer route in dev
* Frontend dev console toggle

---

## 21) Project Timeline (Weekend)

* **M0 (6h):** Monorepo scaffold, envs, typecheck/lint/test green
* **M1 (Day 1):** Wallet + Onramp + x402 mocks + Bet (A) tx
* **M2 (Day 2):** LZ hedge A→B + confirm A
* **M3 (Day 3):** CCIP payout + Receipts + README + 2-min demo script

---

## 22) Demo Script (2 minutes)

1. Show wallet address & 0 balance → click faucet → refresh shows balance.
2. Click **Plan** → odds + EV visible.
3. Click **Execute** → show x402 ledger + **txA link**.
4. Click **Hedge** → show **LZ msg id**, **txB**, **confirmTxA** links.
5. Click **Payout** → show **ccipTxA**, **ccipRxB** links.
6. Open **Receipts** → **Copy Demo Proof** → paste into notes.

---

## 23) Open Questions / TODOs

* Finalize actual **testnet chain selectors** (LayerZero & CCIP).
* Confirm token choice (USDC test token addresses) per selected testnets.
* Decide minimal confirm path (Composer vs simple follow-up) based on time.

---

## 24) Appendix

### `.cursorrules`

```
# Goals
- Keep repo compiling; tests green at each step.
# Style
- TypeScript strict; minimal any; small pure modules.
# Guardrails
- After writing files, run typecheck & tests; fix before proceeding.
# If an SDK import is unclear
- Create a typed wrapper with TODO + return deterministic mock to keep flows working.
```

### Example EV Calculation (pseudo)

```
EV = p(win)*payout - p(loss)*stake
# Use mocked implied probabilities derived from decimal odds for demo.
```

---
