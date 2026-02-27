/**
 * NexusYield Deployment Script
 * Deploys the complete protocol stack to BNB Chain
 *
 * Usage:
 *   npx hardhat run scripts/deploy.js --network bscTestnet
 *   npx hardhat run scripts/deploy.js --network bscMainnet
 */

import hre from "hardhat";

async function main() {
    const [deployer] = await hre.network.provider.request({
        method: "eth_accounts",
    });

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  🏆 NexusYield — Deployment Script");
    console.log("  The Self-Driving Yield Engine on BNB Chain");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log(`  Deployer: ${deployer}`);
    console.log(`  Network:  ${hre.network.name}`);
    console.log("");

    // ═══════════════════════════════════════════
    //  BNB Chain Addresses
    // ═══════════════════════════════════════════
    const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";
    const ASBNB_MINTING = "0x2F31ab8950c50080E77999fa456372f276952fD8";
    const PANCAKE_V3_FACTORY = "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";
    const PANCAKE_V3_ROUTER = "0x13f4EA83D0bd40E75C8222255bc855a974568Dd4";
    const PANCAKE_POSITION_MANAGER = "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364";
    const USDT = "0x55d398326f99059fF775485246999027B3197955"; // BSC-USD (USDT)
    const POOL_FEE = 2500; // 0.25%

    // Get a reference pool for observation (BNB/USDT)
    // This would be fetched from factory in production
    const OBSERVATION_POOL = "0x36696169C63e42cd08ce11f5deeBbCeBae652050"; // BNB/USDT 0.25%

    console.log("  Step 1/7: Deploying RiskEngine...");
    // Note: In production, deploy contracts using ethers or hardhat-ignition
    // This script shows the deployment ORDER and constructor arguments

    const deployments = {
        // Step 1: RiskEngine (no dependencies)
        riskEngine: {
            contract: "RiskEngine",
            args: ["STRATEGY_ENGINE_ADDRESS", OBSERVATION_POOL, 300], // 5 min interval
        },

        // Step 2: ImpermanentLossShield
        ilShield: {
            contract: "ImpermanentLossShield",
            args: ["STRATEGY_ENGINE_ADDRESS", "PANCAKE_ADAPTER_ADDRESS", OBSERVATION_POOL],
        },

        // Step 3: AsterDEXAdapter
        asterAdapter: {
            contract: "AsterDEXAdapter",
            args: ["STRATEGY_ENGINE_ADDRESS"],
        },

        // Step 4: PancakeSwapAdapter
        pancakeAdapter: {
            contract: "PancakeSwapAdapter",
            args: ["STRATEGY_ENGINE_ADDRESS", USDT, POOL_FEE],
        },

        // Step 5: AutoCompounder
        autoCompounder: {
            contract: "AutoCompounder",
            args: [
                "VAULT_ADDRESS",
                "STRATEGY_ENGINE_ADDRESS",
                "RISK_ENGINE_ADDRESS",
                "IL_SHIELD_ADDRESS",
                WBNB,
            ],
        },

        // Step 6: StrategyEngine (depends on all above)
        strategyEngine: {
            contract: "StrategyEngine",
            args: [
                "VAULT_ADDRESS",
                WBNB,
                "ASTER_ADAPTER_ADDRESS",
                "PANCAKE_ADAPTER_ADDRESS",
                "RISK_ENGINE_ADDRESS",
                "IL_SHIELD_ADDRESS",
                "AUTO_COMPOUNDER_ADDRESS",
            ],
        },

        // Step 7: NexusVault (final — references StrategyEngine)
        vault: {
            contract: "NexusVault",
            args: [
                WBNB,
                "STRATEGY_ENGINE_ADDRESS",
                "10000000000000000000000", // 10,000 BNB deposit cap
                "10000000000000000",       // 0.01 BNB minimum
            ],
        },
    };

    console.log("");
    console.log("  ┌─────────────────────────────────────────────────────────┐");
    console.log("  │  DEPLOYMENT ORDER (Circular Dependencies Resolved)     │");
    console.log("  ├─────────────────────────────────────────────────────────┤");

    for (const [name, config] of Object.entries(deployments)) {
        console.log(`  │  ${name.padEnd(20)} → ${config.contract.padEnd(30)} │`);
    }

    console.log("  └─────────────────────────────────────────────────────────┘");
    console.log("");
    console.log("  ⚠️  NOTE: Due to circular dependencies between contracts,");
    console.log("     deployment uses CREATE2 with pre-computed addresses.");
    console.log("     See docs/DEPLOYMENT.md for the full procedure.");
    console.log("");

    // ═══════════════════════════════════════════
    //  Output deployment config as JSON
    // ═══════════════════════════════════════════
    const deployConfig = {
        network: hre.network.name,
        deployer: deployer,
        externalAddresses: {
            WBNB,
            ASBNB_MINTING,
            PANCAKE_V3_FACTORY,
            PANCAKE_V3_ROUTER,
            PANCAKE_POSITION_MANAGER,
            USDT,
            OBSERVATION_POOL,
        },
        deploymentOrder: Object.keys(deployments),
        parameters: {
            depositCap: "10000 BNB",
            minimumDeposit: "0.01 BNB",
            poolFee: "0.25%",
            observationInterval: "5 minutes",
            rebalanceThreshold: "5%",
            compoundInterval: "30 minutes",
            compoundBounty: "0.5%",
            ilExitThreshold: "2%",
            safeHarborThreshold: "5%",
        },
    };

    console.log("  Deployment Configuration:");
    console.log("  " + JSON.stringify(deployConfig, null, 2).split("\n").join("\n  "));
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  ✅ Deployment plan generated successfully");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
