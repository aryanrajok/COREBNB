/**
 * NexusYield — Contract Addresses & ABIs
 * Used by frontend for Web3 integration
 */

// ═══════════════════════════════════════════════════════════
//  BNB Chain Contract Addresses
//  Replace these after deployment
// ═══════════════════════════════════════════════════════════

const CONTRACTS = {
    // External Protocols (BSC Testnet — Deployed Mock Contracts)
    WBNB: "0xbc241Ff0c40890F29A5cE726D4B700EC0d855B24",
    ASBNB_TOKEN: "0x846A4a2216E1c9f57d659FA7f01fF1AB439ebe89",
    ASBNB_MINTING: "0x846A4a2216E1c9f57d659FA7f01fF1AB439ebe89",
    USDF_TOKEN: "0x0000000000000000000000000000000000000000",
    PANCAKE_ROUTER: "0x0000000000000000000000000000000000000000",

    // NexusYield Protocol (BSC Testnet — LIVE)
    VAULT: "0x1F8a26b1A713fAad9BDC1dBA506F10613777f1f2",
    STRATEGY_ENGINE: "0x9b21F8cA3662C731185513EBe27d968c70A6c620",
    RISK_ENGINE: "0xaa49bE915DD8cA14dA49d7DE2cdCdE2F2cCE1666",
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
    "event Deposit(address indexed sender, address indexed owner, uint256 assets, uint256 shares)",
    "event Withdraw(address indexed sender, address indexed receiver, address indexed owner, uint256 assets, uint256 shares)",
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
window.VAULT_ADDRESS = CONTRACTS.VAULT;
window.WBNB_ADDRESS = CONTRACTS.WBNB;
window.STRATEGY_ADDRESS = CONTRACTS.STRATEGY_ENGINE;
window.RISK_ENGINE_ADDRESS = CONTRACTS.RISK_ENGINE;
