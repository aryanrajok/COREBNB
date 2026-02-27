// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "hardhat/console.sol";
import "../contracts/core/NexusVault.sol";
import "../contracts/core/StrategyEngine.sol";
import "../contracts/modules/RiskEngine.sol";
import "../contracts/modules/AutoCompounder.sol";
import "../contracts/modules/ImpermanentLossShield.sol";
import "../contracts/libraries/VolatilityMath.sol";
import "../contracts/mocks/Mocks.sol";

/**
 * @title NexusYieldTest
 * @notice Solidity tests for NexusYield protocol
 * @dev Runs natively in Hardhat 3 without external test framework
 */
contract VolatilityMathTest {
    using VolatilityMath for uint256[];

    /// @dev Test IL calculation with equal prices (no IL)
    function testILZeroWhenPricesEqual() public pure {
        uint256 il = VolatilityMath.calculateIL(1e18, 1e18);
        assert(il == 0);
    }

    /// @dev Test IL increases with price divergence
    function testILIncreasesWithDivergence() public pure {
        uint256 il1 = VolatilityMath.calculateIL(1e18, 1.1e18);
        uint256 il2 = VolatilityMath.calculateIL(1e18, 1.5e18);
        uint256 il3 = VolatilityMath.calculateIL(1e18, 2e18);

        // More divergence = more IL
        assert(il2 > il1);
        assert(il3 > il2);
    }

    /// @dev Test IL is symmetric (price going up or down gives same IL)
    function testILSymmetric() public pure {
        uint256 ilUp = VolatilityMath.calculateIL(1e18, 2e18);
        uint256 ilDown = VolatilityMath.calculateIL(2e18, 1e18);
        // Should be equal (symmetric formula)
        assert(ilUp == ilDown);
    }

    /// @dev Test risk-to-allocation at zero risk
    function testAllocationAtZeroRisk() public pure {
        (uint256 safe, uint256 aggressive) = VolatilityMath.riskToAllocation(0);
        assert(safe == 3000);       // 30%
        assert(aggressive == 7000); // 70%
    }

    /// @dev Test allocation at max risk
    function testAllocationAtMaxRisk() public pure {
        (uint256 safe, uint256 aggressive) = VolatilityMath.riskToAllocation(100);
        assert(safe == 10000);     // 100%
        assert(aggressive == 0);   // 0%
    }

    /// @dev Test allocation at medium risk
    function testAllocationAtMediumRisk() public pure {
        (uint256 safe, uint256 aggressive) = VolatilityMath.riskToAllocation(50);
        assert(safe == 6500);      // 65%
        assert(aggressive == 3500); // 35%
    }

    /// @dev Test TWAP deviation with identical values
    function testTwapDeviationZero() public pure {
        uint256 deviation = VolatilityMath.twapDeviation(1e18, 1e18);
        assert(deviation == 0);
    }

    /// @dev Test TWAP deviation with difference
    function testTwapDeviationNonZero() public pure {
        uint256 deviation = VolatilityMath.twapDeviation(1.1e18, 1e18);
        // Should be ~10%
        assert(deviation > 0.09e18 && deviation < 0.11e18);
    }

    /// @dev Test sqrt function
    function testSqrt() public pure {
        assert(VolatilityMath.sqrt(0) == 0);
        assert(VolatilityMath.sqrt(1) == 1);
        assert(VolatilityMath.sqrt(4) == 2);
        assert(VolatilityMath.sqrt(9) == 3);
        assert(VolatilityMath.sqrt(100) == 10);
    }

    /// @dev Test volatility calculation with constant prices (zero volatility)
    function testZeroVolatility() public pure {
        uint256[] memory prices = new uint256[](5);
        for (uint256 i = 0; i < 5; i++) {
            prices[i] = 1e18;
        }
        uint256 vol = VolatilityMath.calculateVolatility(prices, 5);
        assert(vol == 0);
    }

    /// @dev Test volatility with varied prices
    function testNonZeroVolatility() public pure {
        uint256[] memory prices = new uint256[](5);
        prices[0] = 1.00e18;
        prices[1] = 1.02e18;
        prices[2] = 0.98e18;
        prices[3] = 1.05e18;
        prices[4] = 0.95e18;
        uint256 vol = VolatilityMath.calculateVolatility(prices, 5);
        assert(vol > 0); // Should have some volatility
    }
}

/**
 * @title NexusVaultTest
 * @notice Tests for NexusVault deployment and basic state
 */
contract NexusVaultTest {
    MockWBNB public wbnb;
    NexusVault public vault;

    constructor() {
        wbnb = new MockWBNB();
    }

    /// @dev Test vault has correct name
    function testVaultName() public {
        NexusVault v = new NexusVault(
            IERC20(address(wbnb)),
            address(this),
            1000e18,
            0.01e18
        );
        assert(keccak256(bytes(v.name())) == keccak256(bytes("NexusVault BNB")));
    }

    /// @dev Test vault has correct symbol
    function testVaultSymbol() public {
        NexusVault v = new NexusVault(
            IERC20(address(wbnb)),
            address(this),
            1000e18,
            0.01e18
        );
        assert(keccak256(bytes(v.symbol())) == keccak256(bytes("nvBNB")));
    }

    /// @dev Test initial total assets is zero
    function testInitialTotalAssetsZero() public {
        NexusVault v = new NexusVault(
            IERC20(address(wbnb)),
            address(this),
            1000e18,
            0.01e18
        );
        assert(v.totalAssets() == 0);
    }

    /// @dev Test deposit cap is set correctly
    function testDepositCap() public {
        NexusVault v = new NexusVault(
            IERC20(address(wbnb)),
            address(this),
            500e18,
            0.01e18
        );
        assert(v.depositCap() == 500e18);
    }

    /// @dev Test minimum deposit is set correctly
    function testMinimumDeposit() public {
        NexusVault v = new NexusVault(
            IERC20(address(wbnb)),
            address(this),
            1000e18,
            0.05e18
        );
        assert(v.minimumDeposit() == 0.05e18);
    }
}
