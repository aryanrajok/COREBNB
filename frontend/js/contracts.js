/**
 * NexusYield — Contract Addresses & ABIs
 * Used by frontend for Web3 integration
 */

// ═══════════════════════════════════════════════════════════
//  BNB Chain Contract Addresses
//  Replace these after deployment
// ═══════════════════════════════════════════════════════════

const CONTRACTS = {
    // External Protocols
    WBNB: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    ASBNB_TOKEN: "0x77734e70b6E88b4d82fE632a168EDf6e700912b6",
    ASBNB_MINTING: "0x2F31ab8950c50080E77999fa456372f276952fD8",
    USDF_TOKEN: "0x5A110fC00474038f6c02E89C707D638602EA44B5",
    PANCAKE_ROUTER: "0x13f4EA83D0bd40E75C8222255bc855a974568Dd4",

    // NexusYield Protocol (UPDATE AFTER DEPLOYMENT)
    VAULT: "0x0000000000000000000000000000000000000000",
    STRATEGY_ENGINE: "0x0000000000000000000000000000000000000000",
    RISK_ENGINE: "0x0000000000000000000000000000000000000000",
    AUTO_COMPOUNDER: "0x0000000000000000000000000000000000000000",
};

// BNB Chain IDs
const CHAIN_IDS = {
    BSC_MAINNET: 56,
    BSC_TESTNET: 97,
};

// ═══════════════════════════════════════════════════════════
//  Minimal ABIs for Frontend Interaction
// ═══════════════════════════════════════════════════════════

const VAULT_ABI = [
    "function deposit(uint256 assets, address receiver) external returns (uint256)",
    "function withdraw(uint256 assets, address receiver, address owner) external returns (uint256)",
    "function redeem(uint256 shares, address receiver, address owner) external returns (uint256)",
    "function totalAssets() external view returns (uint256)",
    "function totalSupply() external view returns (uint256)",
    "function balanceOf(address account) external view returns (uint256)",
    "function convertToShares(uint256 assets) external view returns (uint256)",
    "function convertToAssets(uint256 shares) external view returns (uint256)",
    "function previewDeposit(uint256 assets) external view returns (uint256)",
    "function previewRedeem(uint256 shares) external view returns (uint256)",
    "function currentAPY() external view returns (uint256)",
    "function getMetrics() external view returns (uint256,uint256,uint256,uint256,uint256,uint256)",
    "function totalDeployed() external view returns (uint256)",
    "function totalYieldGenerated() external view returns (uint256)",
    "function harvest() external returns (uint256)",
    "function deployToStrategy() external",
    "function name() external view returns (string)",
    "function symbol() external view returns (string)",
    "function decimals() external view returns (uint8)",
    "function approve(address spender, uint256 amount) external returns (bool)",
    "event YieldHarvested(uint256 yieldAmount, uint256 newTotalAssets, uint256 timestamp)",
];

const STRATEGY_ABI = [
    "function getStrategyMetrics() external view returns (uint256,uint256,uint256,uint256,uint256,bool,uint256,uint256)",
    "function rebalance() external",
    "function totalCapital() external view returns (uint256)",
    "function asterAllocation() external view returns (uint256)",
    "function pancakeAllocation() external view returns (uint256)",
    "function rebalanceCount() external view returns (uint256)",
    "function safeHarborActive() external view returns (bool)",
    "event Rebalanced(uint256 asterBps, uint256 pancakeBps, uint256 riskScore, uint256 timestamp)",
    "event SafeHarborActivated(uint256 capitalMoved, uint256 timestamp)",
];

const RISK_ENGINE_ABI = [
    "function getRiskScore() external view returns (uint256)",
    "function getRiskMetrics() external view returns (uint256,uint256,uint256,uint256,uint256)",
    "function observe() external",
    "function getTWAPDeviation() external view returns (uint256)",
    "function currentVolatility() external view returns (uint256)",
    "event RiskUpdated(uint256 riskScore, uint256 volatility, uint256 price, uint256 timestamp)",
];

const COMPOUNDER_ABI = [
    "function compound() external",
    "function isCompoundProfitable() external view returns (bool, uint256)",
    "function getMetrics() external view returns (uint256,uint256,uint256,uint256,uint256)",
    "function getCompoundHistory() external view returns (tuple(address,uint256,uint256,uint256)[])",
    "event Compounded(address indexed caller, uint256 yieldAmount, uint256 bounty, uint256 timestamp)",
];

const ERC20_ABI = [
    "function balanceOf(address) external view returns (uint256)",
    "function approve(address, uint256) external returns (bool)",
    "function allowance(address, address) external view returns (uint256)",
    "function decimals() external view returns (uint8)",
];

// Exposed as globals for browser usage (no bundler)

