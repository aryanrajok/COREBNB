// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title VolatilityMath
 * @notice Library for on-chain volatility calculations using TWAP deviation
 * @dev Used by RiskEngine the calculate real-time risk scores
 */
library VolatilityMath {
    uint256 internal constant PRECISION = 1e18;
    uint256 internal constant BPS = 10000;

    /// @notice Calculate the standard deviation approximation from price observations
    /// @param prices Array of price observations (scaled by 1e18)
    /// @param count Number of valid observations
    /// @return volatility The volatility score (scaled by 1e18)
    function calculateVolatility(
        uint256[] memory prices,
        uint256 count
    ) internal pure returns (uint256 volatility) {
        if (count < 2) return 0;

        // Calculate mean
        uint256 sum = 0;
        for (uint256 i = 0; i < count; i++) {
            sum += prices[i];
        }
        uint256 mean = sum / count;
        if (mean == 0) return 0;

        // Calculate variance (sum of squared deviations)
        uint256 varianceSum = 0;
        for (uint256 i = 0; i < count; i++) {
            uint256 diff;
            if (prices[i] > mean) {
                diff = prices[i] - mean;
            } else {
                diff = mean - prices[i];
            }
            varianceSum += (diff * diff) / PRECISION;
        }

        // Standard deviation approximation using Babylonian sqrt
        uint256 variance = varianceSum / count;
        volatility = sqrt(variance);

        // Normalize to percentage of mean
        volatility = (volatility * PRECISION) / mean;
    }

    /// @notice Calculate the TWAP deviation between two time periods
    /// @param currentTWAP Current TWAP price
    /// @param historicalTWAP Historical TWAP price
    /// @return deviation The percentage deviation (scaled by 1e18)
    function twapDeviation(
        uint256 currentTWAP,
        uint256 historicalTWAP
    ) internal pure returns (uint256 deviation) {
        if (historicalTWAP == 0) return 0;

        if (currentTWAP > historicalTWAP) {
            deviation = ((currentTWAP - historicalTWAP) * PRECISION) / historicalTWAP;
        } else {
            deviation = ((historicalTWAP - currentTWAP) * PRECISION) / historicalTWAP;
        }
    }

    /// @notice Convert a risk score to an allocation weight
    /// @param riskScore Risk score (0 = safe, 100 = extreme risk)
    /// @return safeAllocation Percentage to allocate to safe strategy (AsterDEX)
    /// @return aggressiveAllocation Percentage to allocate to aggressive (PancakeSwap LP)
    function riskToAllocation(
        uint256 riskScore
    ) internal pure returns (uint256 safeAllocation, uint256 aggressiveAllocation) {
        if (riskScore > 100) riskScore = 100;

        // Higher risk = more to safe (AsterDEX), less to aggressive (PancakeSwap)
        // Risk 0:   30% safe, 70% aggressive
        // Risk 50:  65% safe, 35% aggressive
        // Risk 100: 100% safe, 0% aggressive
        safeAllocation = 3000 + (riskScore * 70); // 30% + risk * 0.7%
        aggressiveAllocation = BPS - safeAllocation;
    }

    /// @notice Calculate impermanent loss for a concentrated liquidity position
    /// @param priceAtEntry Price when LP position was opened
    /// @param currentPrice Current price
    /// @return ilBps Impermanent loss in basis points
    function calculateIL(
        uint256 priceAtEntry,
        uint256 currentPrice
    ) internal pure returns (uint256 ilBps) {
        if (priceAtEntry == 0 || currentPrice == 0) return 0;

        // IL formula: IL = 2 * sqrt(r) / (1 + r) - 1
        // where r = currentPrice / priceAtEntry
        uint256 r;
        if (currentPrice >= priceAtEntry) {
            r = (currentPrice * PRECISION) / priceAtEntry;
        } else {
            r = (priceAtEntry * PRECISION) / currentPrice;
        }

        uint256 sqrtR = sqrt(r * PRECISION); // sqrt(r) scaled by 1e18
        uint256 numerator = 2 * sqrtR;
        uint256 denominator = PRECISION + r;

        // IL = 1 - (2 * sqrt(r) / (1 + r))
        uint256 ratio = (numerator * PRECISION) / denominator;
        if (ratio >= PRECISION) {
            ilBps = 0;
        } else {
            ilBps = ((PRECISION - ratio) * BPS) / PRECISION;
        }
    }

    /// @notice Babylonian square root
    /// @param x The value to take the square root of
    /// @return y The square root (floor)
    function sqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }
}
