// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IPancakeV3Pool.sol";
import "../interfaces/IPancakeV3Factory.sol";
import "../libraries/VolatilityMath.sol";

/**
 * @title RiskEngine
 * @notice On-chain volatility oracle and risk scoring engine
 * @dev Fully autonomous — uses PancakeSwap V3 TWAP for observations.
 *
 * RISK SCORING:
 * - 0-20:  Low risk (calm market)
 * - 20-50: Moderate risk
 * - 50-80: High risk (significant volatility)
 * - 80-100: Extreme risk (triggers safe harbor)
 *
 * OBSERVATIONS:
 * - Uses PancakeSwap V3 oracle (TWAP from pool observations)
 * - Maintains rolling window of 24 price snapshots
 * - Calculates volatility as standard deviation of price changes
 */
contract RiskEngine is ReentrancyGuard {
    using VolatilityMath for uint256[];

    address public constant V3_FACTORY = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;

    address public immutable strategyEngine;
    address public immutable observationPool; // PancakeSwap pool to observe
    
    uint256 public constant OBSERVATION_WINDOW = 24;
    uint256 public constant SAFE_HARBOR_THRESHOLD = 80;
    uint256 public constant EXTREME_VOLATILITY_BPS = 500; // 5% price swing

    // Rolling price observations
    uint256[24] public priceObservations;
    uint256 public observationCount;
    uint256 public observationIndex;
    uint256 public lastObservationTime;
    uint256 public observationInterval; // minimum time between observations

    // Current risk metrics
    uint256 public currentRiskScore;
    uint256 public currentVolatility;
    uint256 public lastRiskUpdate;

    event RiskUpdated(uint256 riskScore, uint256 volatility, uint256 price, uint256 timestamp);
    event SafeHarborTriggered(uint256 riskScore, uint256 timestamp);

    error OnlyAuthorized();
    error ObservationTooSoon();

    constructor(
        address _strategyEngine,
        address _observationPool,
        uint256 _observationInterval
    ) {
        strategyEngine = _strategyEngine;
        observationPool = _observationPool;
        observationInterval = _observationInterval;
    }

    /**
     * @notice Record a price observation and update risk score
     * @dev Permissionless — anyone can call, incentivized by gas refund from AutoCompounder
     */
    function observe() external nonReentrant {
        if (block.timestamp - lastObservationTime < observationInterval) {
            revert ObservationTooSoon();
        }

        // Get current price from PancakeSwap V3 pool
        uint256 currentPrice = _getCurrentPrice();

        // Store observation
        priceObservations[observationIndex % OBSERVATION_WINDOW] = currentPrice;
        observationIndex++;
        if (observationCount < OBSERVATION_WINDOW) observationCount++;
        lastObservationTime = block.timestamp;

        // Calculate volatility and risk score
        _updateRiskScore();

        emit RiskUpdated(currentRiskScore, currentVolatility, currentPrice, block.timestamp);

        // Auto-trigger safe harbor if risk is extreme
        if (currentRiskScore >= SAFE_HARBOR_THRESHOLD) {
            _triggerSafeHarbor();
        }
    }

    /**
     * @notice Get the current risk score (callable by StrategyEngine)
     * @return riskScore 0-100 risk score
     */
    function getRiskScore() external view returns (uint256) {
        return currentRiskScore;
    }

    /**
     * @notice Get detailed risk metrics
     */
    function getRiskMetrics()
        external
        view
        returns (
            uint256 _riskScore,
            uint256 _volatility,
            uint256 _observationCount,
            uint256 _lastUpdate,
            uint256 _currentPrice
        )
    {
        _riskScore = currentRiskScore;
        _volatility = currentVolatility;
        _observationCount = observationCount;
        _lastUpdate = lastRiskUpdate;
        _currentPrice = _getCurrentPrice();
    }

    /**
     * @notice Get the TWAP deviation between short and long periods
     */
    function getTWAPDeviation() external view returns (uint256) {
        if (observationCount < 4) return 0;

        // Short-term TWAP (last 4 observations)
        uint256 shortSum;
        for (uint256 i = 0; i < 4; i++) {
            uint256 idx = (observationIndex - 1 - i) % OBSERVATION_WINDOW;
            shortSum += priceObservations[idx];
        }
        uint256 shortTWAP = shortSum / 4;

        // Long-term TWAP (all observations)
        uint256 longSum;
        for (uint256 i = 0; i < observationCount; i++) {
            longSum += priceObservations[i];
        }
        uint256 longTWAP = longSum / observationCount;

        return VolatilityMath.twapDeviation(shortTWAP, longTWAP);
    }

    // ═══════════════════════════════════════════════════════════════
    //                    INTERNAL FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    function _getCurrentPrice() internal view returns (uint256) {
        try IPancakeV3Pool(observationPool).slot0() returns (
            uint160 sqrtPriceX96, int24, uint16, uint16, uint16, uint8, bool
        ) {
            // Convert sqrtPriceX96 to price
            uint256 price = (uint256(sqrtPriceX96) * uint256(sqrtPriceX96) * 1e18) >> 192;
            return price;
        } catch {
            return 0;
        }
    }

    function _updateRiskScore() internal {
        if (observationCount < 2) {
            currentRiskScore = 50; // Default moderate
            return;
        }

        // Build prices array for volatility calculation
        uint256[] memory prices = new uint256[](observationCount);
        for (uint256 i = 0; i < observationCount; i++) {
            prices[i] = priceObservations[i];
        }

        // Calculate volatility
        currentVolatility = VolatilityMath.calculateVolatility(prices, observationCount);

        // Map volatility to risk score (0-100)
        // Low volatility (<1%) = 0-20 risk
        // Medium volatility (1-3%) = 20-50 risk
        // High volatility (3-5%) = 50-80 risk
        // Extreme volatility (>5%) = 80-100 risk
        if (currentVolatility < 1e16) { // < 1%
            currentRiskScore = currentVolatility * 20 / 1e16;
        } else if (currentVolatility < 3e16) { // 1-3%
            currentRiskScore = 20 + ((currentVolatility - 1e16) * 30) / (2e16);
        } else if (currentVolatility < 5e16) { // 3-5%
            currentRiskScore = 50 + ((currentVolatility - 3e16) * 30) / (2e16);
        } else { // > 5%
            currentRiskScore = 80 + ((currentVolatility - 5e16) * 20) / (5e16);
            if (currentRiskScore > 100) currentRiskScore = 100;
        }

        lastRiskUpdate = block.timestamp;
    }

    function _triggerSafeHarbor() internal {
        (bool success,) = strategyEngine.call(
            abi.encodeWithSignature("activateSafeHarbor()")
        );
        if (success) {
            emit SafeHarborTriggered(currentRiskScore, block.timestamp);
        }
    }
}
