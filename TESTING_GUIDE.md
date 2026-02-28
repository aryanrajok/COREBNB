# 🧪 NexusYield — End-to-End User Flow Testing Guide

> How NexusYield works for a real user, from depositing BNB to earning yield autonomously.

---

## The Problem NexusYield Solves

A regular DeFi user has BNB and wants to earn yield. Today they must:
- Manually research which protocol gives best returns
- Manually move funds between protocols when rates change
- Manually compound rewards (pay gas every time)
- Watch prices 24/7 to avoid impermanent loss
- React fast during market crashes (they can't — they sleep)

**NexusYield does ALL of this automatically. The user just deposits BNB.**

---

## End-to-End Flow

```
USER DEPOSITS BNB
       ↓
  ┌─────────────────────────────────────────────┐
  │            NEXUS VAULT (ERC-4626)           │
  │  Accepts BNB → Mints nvBNB shares to user  │
  └──────────────────┬──────────────────────────┘
                     ↓
  ┌─────────────────────────────────────────────┐
  │           STRATEGY ENGINE                    │
  │  Reads risk score → Decides allocation      │
  │                                              │
  │  Low Risk (score < 30):                      │
  │    30% AsterDEX + 70% PancakeSwap           │
  │                                              │
  │  Medium Risk (score 30-60):                  │
  │    60% AsterDEX + 40% PancakeSwap           │
  │                                              │
  │  High Risk (score > 60):                     │
  │    90% AsterDEX + 10% PancakeSwap           │
  │                                              │
  │  CRITICAL (score > 80):                      │
  │    100% AsterDEX (Safe Harbor Mode)          │
  └───────┬─────────────────────┬───────────────┘
          ↓                     ↓
  ┌──────────────┐    ┌──────────────────┐
  │  ASTERDEX    │    │  PANCAKESWAP V3  │
  │  (Safe Yield)│    │  (High Yield)    │
  │              │    │                  │
  │  BNB → asBNB │    │  BNB → LP Pos.  │
  │  ~8-12% APY  │    │  ~20-40% APY    │
  │  Zero IL risk│    │  Has IL risk     │
  └──────────────┘    └──────────────────┘
          ↓                     ↓
  ┌─────────────────────────────────────────────┐
  │          YIELD GENERATED                     │
  │  asBNB appreciates + LP fees + rewards      │
  └──────────────────┬──────────────────────────┘
                     ↓
  ┌─────────────────────────────────────────────┐
  │         AUTO-COMPOUNDER                      │
  │  Anyone can trigger compound()               │
  │  → Harvests all yield                        │
  │  → Re-deploys into strategy                  │
  │  → Caller earns 1% bounty                    │
  │  → Compounds every few hours                 │
  └──────────────────┬──────────────────────────┘
                     ↓
  ┌─────────────────────────────────────────────┐
  │     PROTECTION LAYER (runs continuously)     │
  │                                              │
  │  Risk Engine:                                │
  │    → Reads PancakeSwap TWAP every block      │
  │    → Calculates volatility from price history│
  │    → Updates risk score (0-100)              │
  │    → Triggers rebalance if needed            │
  │                                              │
  │  IL Shield:                                  │
  │    → Monitors impermanent loss on LP         │
  │    → If IL > 2%: exits PancakeSwap position  │
  │    → If IL > 5%: activates SAFE HARBOR       │
  │    → Moves everything to AsterDEX            │
  │                                              │
  │  Safe Harbor:                                │
  │    → 100% funds in AsterDEX (zero IL risk)   │
  │    → Stays until market calms down           │
  │    → Auto-exits when risk drops below 30     │
  └──────────────────┬──────────────────────────┘
                     ↓
  USER WITHDRAWS ANYTIME
  nvBNB → BNB (now worth MORE than deposited)
```

---

## Step-by-Step Testing

### Prerequisites

```bash
cd "e:\projects\CORE BNB"
npm install
```

---

### TEST 1: Compile the Smart Contracts

This verifies all protocol logic is valid Solidity and ready to deploy.

```bash
npx hardhat compile
```

**Expected**: All 15 contracts compile with no errors.  
**What this proves**: The entire protocol stack (vault, strategy, risk engine, adapters, shield, compounder) is valid and deployable.

---

### TEST 2: User Deposits BNB (Unit Test)

This tests: *"Can a user deposit BNB and receive vault shares?"*

```bash
npx hardhat test test/Integration.t.sol --grep "deposit"
```

**What happens in the test:**
1. User wraps 1 BNB into WBNB
2. User approves vault to spend WBNB
3. User calls `vault.deposit(1 BNB)`
4. Vault mints nvBNB shares to user
5. Vault sends the BNB to StrategyEngine

**Expected**: User receives nvBNB shares equal to their deposit (1:1 at start).  
**What this proves**: The deposit flow works — user's BNB enters the protocol.

---

### TEST 3: User Withdraws BNB (Unit Test)

This tests: *"Can a user withdraw their BNB at any time?"*

```bash
npx hardhat test test/Integration.t.sol --grep "withdraw"
```

**What happens in the test:**
1. User has nvBNB shares from a previous deposit
2. User calls `vault.withdraw(amount)`
3. Vault burns the nvBNB shares
4. Vault returns WBNB to user

**Expected**: User gets back their deposited amount (+ any yield earned).  
**What this proves**: The protocol is non-custodial — users can exit anytime, no lock period.

---

### TEST 4: AsterDEX Yield Generation

This tests: *"Does the protocol actually earn yield from AsterDEX?"*

```bash
npx hardhat test test/Integration.t.sol --grep "asBNB"
```

**What happens in the test:**
1. AsterDEXAdapter receives WBNB from StrategyEngine
2. Adapter deposits WBNB into AsterDEX Earn
3. AsterDEX mints asBNB tokens (these appreciate over time)
4. When withdrawn, asBNB is worth MORE than the original WBNB

**Expected**: asBNB is minted successfully.  
**What this proves**: The primary yield source (AsterDEX) is integrated and working.

---

### TEST 5: Risk Engine Initialization

This tests: *"Does the risk monitoring system start correctly?"*

```bash
npx hardhat test test/Integration.t.sol --grep "risk"
```

**What happens in the test:**
1. RiskEngine deploys with PancakeSwap V3 pool as price source
2. Initial risk score = 0 (no data yet)
3. Initial observations = 0

**Expected**: Risk engine starts at score 0 with 0 observations.  
**What this proves**: The autonomous risk monitoring system is ready to protect user funds.

---

### TEST 6: Deposit Cap Protection

This tests: *"Does the protocol reject dangerously large deposits?"*

```bash
npx hardhat test test/Integration.t.sol --grep "cap"
```

**What happens in the test:**
1. User tries to deposit 10,001 BNB (cap is 10,000)
2. Transaction reverts with "Deposit exceeds cap"

**Expected**: Transaction fails — deposit rejected.  
**What this proves**: The protocol has guardrails to prevent concentration risk.

---

### TEST 7: Minimum Deposit Enforcement

This tests: *"Does the protocol reject dust deposits?"*

```bash
npx hardhat test test/Integration.t.sol --grep "minimum"
```

**What happens in the test:**
1. User tries to deposit 0.001 BNB (minimum is 0.01)
2. Transaction reverts with "Below minimum deposit"

**Expected**: Transaction fails — deposit rejected.  
**What this proves**: The protocol prevents uneconomical micro-deposits.

---

### TEST 8: VolatilityMath — IL Calculation

This tests: *"Does the IL math work correctly for protecting users?"*

```bash
npx hardhat test test/NexusYield.t.sol --grep "IL"
```

**What happens in the test:**
1. Calculate IL when price goes UP 2x → result ~5.7%
2. Calculate IL when price goes DOWN 2x → result ~5.7% (symmetric)
3. Calculate IL when price doesn't change → result 0%

**Expected**: IL estimates match known mathematical formulas.  
**What this proves**: The protocol can accurately detect when LP positions are losing money to IL.

---

### TEST 9: Risk-to-Allocation Mapping

This tests: *"Does the protocol move funds to safety when risk increases?"*

```bash
npx hardhat test test/NexusYield.t.sol --grep "allocation"
```

**What happens in the test:**
1. Risk score = 10 (low) → PancakeSwap gets 60%+ allocation (aggressive)
2. Risk score = 90 (high) → PancakeSwap gets ≤20% allocation (defensive)
3. Risk score = 100 (critical) → PancakeSwap gets minimum 10% (safe harbor)

**Expected**: Higher risk → more money moves to safe AsterDEX.  
**What this proves**: The protocol automatically protects user funds during volatile markets.

---

### TEST 10: Run ALL Tests Together

```bash
npx hardhat test
```

**Expected**: All tests pass ✅  
**What this proves**: The entire protocol works end-to-end — deposit, yield, protection, withdrawal.

---

### TEST 11: Frontend Wallet Connection (Manual)

```bash
npx -y serve ./frontend -l 3000
```

Open **http://localhost:3000** in Chrome with MetaMask installed.

| Step | Action | What Happens | What This Proves |
|------|--------|-------------|-----------------|
| 1 | Click **Connect Wallet** | Wallet modal opens with MetaMask, Trust, Coinbase, WalletConnect | Protocol supports multiple wallets |
| 2 | Click **MetaMask** | MetaMask popup opens, asks for password/approval | Real blockchain connection, not fake |
| 3 | Approve in MetaMask | Button shows your real address + BNB balance | Connected to real blockchain |
| 4 | Click address button | Dropdown shows: address, balance, chain, Copy, BscScan, Disconnect | User has full control of connection |
| 5 | Click **Disconnect** | Resets to "Connect Wallet" | User can exit anytime |
| 6 | Click **Connect** again | MetaMask popup opens AGAIN (not auto-connect) | Fresh approval required every time |

---

### TEST 12: Frontend — Simulated Autonomous Operation (Manual)

With the dashboard open at **http://localhost:3000**, observe:

| What You See | What It Represents | Real Protocol Behavior |
|-------------|-------------------|----------------------|
| TVL counter climbing | Total capital in vault | Users depositing BNB |
| APY showing ~24.7% | Blended yield rate | AsterDEX 28.3% × 70% + PancakeSwap 16.8% × 30% |
| Auto-Rebalances counter | Strategy adjustments | Engine moved funds between protocols based on risk |
| Risk Gauge at 23/100 | Current market risk | RiskEngine reading PancakeSwap TWAP — market is calm |
| "Auto-Compound Executed" log | Yield reinvested | AutoCompounder harvested fees and redeployed |
| "Risk Observation Recorded" log | Market monitored | RiskEngine updated volatility reading |
| "Rebalance Triggered" log | Allocation adjusted | StrategyEngine shifted capital based on new risk score |
| "IL Shield Activated" log | Protection event | ImpermanentLossShield detected IL > threshold |
| Donut chart 70/30 | Capital split | 70% in AsterDEX (safe), 30% in PancakeSwap (aggressive) |

---

## Summary: What Makes NexusYield Different

| Traditional DeFi | NexusYield |
|-----------------|------------|
| User manually picks protocols | Smart contract picks optimal allocation |
| User manually compounds | AutoCompounder does it 24/7, anyone can trigger |
| User sleeps through crashes | RiskEngine + IL Shield react in milliseconds |
| User pays gas for every action | Bounty system incentivizes bots to do it |
| User loses money to IL | IL Shield auto-exits before losses grow |
| User needs DeFi expertise | User just deposits BNB and earns |

### The One-Sentence Pitch

> **"Deposit BNB. The smart contracts do everything else — they never sleep, never panic, and never miss a beat."**
