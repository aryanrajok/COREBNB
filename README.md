# 🏆 NexusYield — The Self-Driving Yield Engine

<p align="center">
  <strong>Fully autonomous, non-custodial yield optimization on BNB Chain</strong><br>
  Powered by AsterDEX Earn × PancakeSwap V3
</p>

---

## Philosophy of Design

### Why We Built This

Humans are slow. They sleep. They miss opportunities. They let emotion erode returns.

**NexusYield** is built on a singular conviction: **smart contracts should manage capital, not humans.**

Every design decision in this protocol answers one question: *"Can this be made autonomous, deterministic, and trustless?"* If the answer was no, we removed it.

### The Core Insight

Most yield protocols optimize for a single axis — either maximizing returns OR minimizing risk. NexusYield recognizes that **optimal capital allocation is dynamic and context-dependent.**

In calm markets, aggressive yield stacking through PancakeSwap V3 concentrated liquidity generates superior returns. In volatile markets, the same positions hemorrhage value through impermanent loss. **The market doesn't care about your strategy — your strategy must care about the market.**

NexusYield solves this by implementing an **Adaptive Yield Router** that continuously reads on-chain volatility and programmatically shifts capital between safe (AsterDEX Earn) and aggressive (PancakeSwap V3 LP) strategies.

### Key Assumptions We Challenged

1. **"Keepers are necessary for automation"** — Wrong. Our `AutoCompounder` is permissionless. Anyone can call `compound()` and earn a 0.5% bounty. The market self-selects optimal compound frequency through economic incentives.

2. **"IL protection requires off-chain monitoring"** — Wrong. Our `ImpermanentLossShield` calculates IL entirely on-chain using mathematical formulas and PancakeSwap V3 oracle observations.

3. **"Volatility oracles need Chainlink"** — Wrong. Our `RiskEngine` derives volatility directly from PancakeSwap V3's built-in TWAP oracle, maintaining a 24-observation rolling window for zero external dependency.

4. **"Admin keys are needed for upgrades"** — Wrong. All contract parameters are immutable. The protocol is designed to be **correct at deployment, not correctable after deployment.**

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     NexusYield Protocol                         │
│                                                                 │
│  ┌──────────────┐    ┌──────────────────┐    ┌───────────────┐  │
│  │  NexusVault   │◄──│  StrategyEngine   │──►│  RiskEngine   │  │
│  │  (ERC-4626)   │    │  (Core Logic)     │    │ (Volatility)  │  │
│  └──────┬───────┘    └────────┬─────────┘    └───────┬───────┘  │
│         │                     │                       │          │
│  ┌──────▼───────┐    ┌────────▼─────────┐    ┌───────▼───────┐  │
│  │ AsterDEX     │    │ PancakeSwap      │    │ Impermanent   │  │
│  │ Adapter      │    │ Adapter          │    │ Loss Shield   │  │
│  │ (asBNB)      │    │ (V3 LP)          │    │ (Protection)  │  │
│  └──────────────┘    └──────────────────┘    └───────────────┘  │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │                    AutoCompounder                         │    │
│  │            Permissionless · Incentivized · 24/7           │    │
│  └──────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

## The Four Pillars

### 🔗 Integrate (The Core)
AsterDEX Earn is the **primary yield engine**. The protocol mints asBNB to capture:
- BNB staking rewards (base yield)
- Binance Launchpool & Megadrop rewards
- Up to ~28% APY with zero impermanent loss risk

asBNB also serves as the **safe harbor** — when markets turn volatile, all capital retreats here.

### 📈 Stack (The Growth)
Earned yield is **re-deployed into PancakeSwap V3** concentrated liquidity positions:
- Tight tick ranges around current price for maximum fee capture
- Automated range management
- Fee harvesting and re-compounding
- Combined APY: AsterDEX base + PancakeSwap fees + compound boost

### ⚡ Automate (The Speed)
**Zero manual buttons. Zero multisigs. Zero off-chain triggers.**

The `AutoCompounder` contract enables permissionless compounding:
1. Anyone calls `compound()`
2. Contract harvests all yield
3. Yield is re-deployed to StrategyEngine
4. Caller earns 0.5% bounty
5. System also triggers risk observation and IL check

This creates a **self-sustaining economic loop** — no keeper infrastructure needed.

### 🛡️ Protect (The Trust)
**100% non-custodial. No admin keys. No governance.**

Protection mechanisms:
- **IL Shield**: Monitors LP positions, auto-exits at 2% IL threshold
- **Safe Harbor**: Moves everything to AsterDEX at 5% volatility spike
- **Risk Engine**: 24-observation rolling volatility window from PancakeSwap TWAP
- **Allocation Model**: Risk score 0 → 30/70 (safe/aggressive), Risk 100 → 100/0

---

## Smart Contracts

| Contract | Purpose | Location |
|----------|---------|----------|
| `NexusVault.sol` | ERC-4626 vault, user deposits/withdrawals | `contracts/core/` |
| `StrategyEngine.sol` | Allocation brain, risk-based rebalancing | `contracts/core/` |
| `AsterDEXAdapter.sol` | AsterDEX Earn integration (asBNB) | `contracts/adapters/` |
| `PancakeSwapAdapter.sol` | PancakeSwap V3 LP management | `contracts/adapters/` |
| `RiskEngine.sol` | On-chain volatility oracle & risk scoring | `contracts/modules/` |
| `ImpermanentLossShield.sol` | IL monitoring & auto-exit | `contracts/modules/` |
| `AutoCompounder.sol` | Permissionless compound with bounty | `contracts/modules/` |
| `VolatilityMath.sol` | Math library for volatility calculations | `contracts/libraries/` |

## Key Addresses (BNB Chain Mainnet)

- asBNB Token: `0x77734e70b6E88b4d82fE632a168EDf6e700912b6`
- asBNB Minting: `0x2F31ab8950c50080E77999fa456372f276952fD8`
- USDF Token: `0x5A110fC00474038f6c02E89C707D638602EA44B5`
- USDF Minting: `0xC271fc70dD9E678ac1AB632f797894fe4BE2C345`
- PancakeSwap V3 Router: `0x13f4EA83D0bd40E75C8222255bc855a974568Dd4`
- PancakeSwap V3 Factory: `0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865`
- NonfungiblePositionManager: `0x46A15B0b27311cedF172AB29E4f4766fbE7F4364`
- WBNB: `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c`

## How It Works

```
User deposits BNB
        │
        ▼
   NexusVault (ERC-4626)
   Issues nvBNB shares
        │
        ▼
   StrategyEngine
   Queries RiskEngine
        │
   Risk Score = 23 (LOW)
        │
   ┌────┴────┐
   ▼         ▼
 AsterDEX  PancakeSwap V3
  (70%)      (30%)
   │          │
   │    Concentrated LP
   │    Fee collection
   │          │
   └────┬─────┘
        ▼
   AutoCompounder
   Harvests + Re-deploys
   Caller earns 0.5% bounty
        │
        ▼
   Cycle repeats autonomously
```

## Risk Management

### Allocation Model

| Risk Score | AsterDEX | PancakeSwap | Mode |
|-----------|----------|-------------|------|
| 0-20 | 30% | 70% | Aggressive |
| 20-50 | 45-65% | 35-55% | Balanced |
| 50-80 | 65-90% | 10-35% | Defensive |
| 80-100 | 100% | 0% | Safe Harbor |

### IL Protection Levels

| IL Level | Action |
|----------|--------|
| < 2% | Normal operations, positions maintained |
| 2-5% | Exit trigger — LP positions unwound |
| > 5% | Safe Harbor — all capital to AsterDEX |

## Technical Setup

```bash
# Install dependencies
npm install

# Compile contracts
npx hardhat compile

# Run tests
npx hardhat test

# Deploy
npx hardhat run scripts/deploy.js --network bscMainnet
```

## Economic Design & Sustainability

The protocol generates revenue without extracting value from users:

1. **No deposit/withdrawal fees** — users keep 100% of their capital
2. **No performance fees** — yield goes entirely to depositors
3. **Compound bounties** — 0.5% of compounded yield pays callers (not extracted, it's new yield)
4. **Self-sustaining automation** — economic incentives replace infrastructure costs

## Security Model

- **No admin keys** — all parameters immutable at deployment
- **No privileged operators** — every function is either permissionless or restricted to authorized contracts
- **ReentrancyGuard** on all state-changing functions
- **ERC-4626 standard** for vault composability
- **Immutable contract references** — adapters and modules are set once
- **Safe minimum 5% idle buffer** ensures withdrawals always succeed

---

## License

MIT

---

*Built for the BNB Chain Yield Strategy Hackathon — The Self-Driving Yield Engine*
