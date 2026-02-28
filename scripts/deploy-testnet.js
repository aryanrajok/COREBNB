/**
 * NexusYield — BSC Testnet Deployment Script
 * Works with Hardhat 3.x — uses native hre.artifacts and ethers directly
 * 
 * Usage:
 *   npx hardhat run scripts/deploy-testnet.js --network bscTestnet
 */

import hre from "hardhat";
import { ethers } from "ethers";

async function main() {
    // Hardhat 3 — get provider and signer directly
    const provider = new ethers.JsonRpcProvider(
        "https://data-seed-prebsc-1-s1.binance.org:8545"
    );
    const deployer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    const balance = await provider.getBalance(deployer.address);

    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  🏆 NexusYield — BSC Testnet Deployment");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`  Deployer:  ${deployer.address}`);
    console.log(`  Balance:   ${ethers.formatEther(balance)} tBNB`);
    console.log(`  Network:   BSC Testnet (Chain 97)`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    if (balance === 0n) {
        console.log("  ❌ No tBNB! Get testnet BNB from:");
        console.log("     https://www.bnbchain.org/en/testnet-faucet");
        process.exit(1);
    }

    // Helper to deploy a contract using its compiled artifact
    async function deployContract(name, constructorArgs = []) {
        const artifact = await hre.artifacts.readArtifact(name);
        const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, deployer);
        const contract = await factory.deploy(...constructorArgs);
        await contract.waitForDeployment();
        const addr = await contract.getAddress();
        return { contract, address: addr };
    }

    // ═══════════════════════════════════════════
    //  STEP 1: Deploy Mock External Contracts
    // ═══════════════════════════════════════════

    console.log("  [1/6] Deploying Mock Contracts...");

    const wbnb = await deployContract("MockWBNB");
    console.log(`    ✅ MockWBNB:          ${wbnb.address}`);

    const asBNB = await deployContract("MockAsBNB");
    console.log(`    ✅ MockAsBNB:         ${asBNB.address}`);

    const pool = await deployContract("MockPancakeV3Pool", [wbnb.address, asBNB.address, 2500]);
    console.log(`    ✅ MockPool:          ${pool.address}`);

    const factory = await deployContract("MockPancakeV3Factory");
    console.log(`    ✅ MockFactory:       ${factory.address}`);

    const posManager = await deployContract("MockPositionManager");
    console.log(`    ✅ MockPositionMgr:   ${posManager.address}`);

    console.log("");

    // ═══════════════════════════════════════════
    //  STEP 2: Deploy MockStrategy for Vault
    // ═══════════════════════════════════════════

    console.log("  [2/6] Deploying Mock Strategy...");

    const mockStrategy = await deployContract("MockStrategyForVaultTest", [wbnb.address]);
    console.log(`    ✅ MockStrategy:      ${mockStrategy.address}`);
    console.log("");

    // ═══════════════════════════════════════════
    //  STEP 3: Deploy RiskEngine
    // ═══════════════════════════════════════════

    console.log("  [3/6] Deploying RiskEngine...");

    const riskEngine = await deployContract("RiskEngine", [
        mockStrategy.address,  // strategy engine (mock for now)
        pool.address,          // observation pool
        300                    // 5 minute interval
    ]);
    console.log(`    ✅ RiskEngine:        ${riskEngine.address}`);
    console.log("");

    // ═══════════════════════════════════════════
    //  STEP 4: Deploy NexusVault
    // ═══════════════════════════════════════════

    console.log("  [4/6] Deploying NexusVault...");

    const vault = await deployContract("NexusVault", [
        wbnb.address,                          // WBNB token
        mockStrategy.address,                  // strategy engine
        ethers.parseEther("100"),              // 100 tBNB deposit cap
        ethers.parseEther("0.001")             // 0.001 tBNB minimum
    ]);
    console.log(`    ✅ NexusVault:        ${vault.address}`);
    console.log("");

    // ═══════════════════════════════════════════
    //  STEP 5: Seed MockStrategy with WBNB
    // ═══════════════════════════════════════════

    console.log("  [5/6] Seeding mock strategy with WBNB...");

    const seedAmount = ethers.parseEther("0.01");
    const wrapTx = await wbnb.contract.deposit({ value: seedAmount });
    await wrapTx.wait();
    const transferTx = await wbnb.contract.transfer(mockStrategy.address, seedAmount);
    await transferTx.wait();
    console.log(`    ✅ Sent 0.01 tWBNB to strategy`);
    console.log("");

    // ═══════════════════════════════════════════
    //  STEP 6: Print Summary
    // ═══════════════════════════════════════════

    console.log("  [6/6] Deployment Complete!");
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  📋 DEPLOYED CONTRACT ADDRESSES");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const addresses = {
        WBNB: wbnb.address,
        VAULT: vault.address,
        STRATEGY_ENGINE: mockStrategy.address,
        RISK_ENGINE: riskEngine.address,
        ASBNB: asBNB.address,
        POOL: pool.address,
    };

    for (const [name, addr] of Object.entries(addresses)) {
        console.log(`  ${name.padEnd(20)} ${addr}`);
    }

    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  ✅ Addresses saved to testnet-addresses.json");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    // Save addresses
    const fs = await import("fs");
    fs.writeFileSync(
        "testnet-addresses.json",
        JSON.stringify(addresses, null, 2)
    );
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
