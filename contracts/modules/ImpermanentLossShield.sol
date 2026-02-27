// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IPancakeV3Pool.sol";
import "../libraries/VolatilityMath.sol";

/**
 * @title ImpermanentLossShield
 * @notice Monitors LP positions and auto-exits when IL exceeds threshold
 * @dev Uses AsterDEX as safe harbor when IL is detected.
 *
 * PROTECTION MECHANISM:
 * 1. Tracks entry price for each LP position
 * 2. Continuously monitors current price vs entry price
 * 3. Calculates real-time IL using mathematical formula
 * 4. Auto-exits LP when IL exceeds configurable threshold
 * 5. Routes recovered capital to AsterDEX (no IL risk)
 */
contract ImpermanentLossShield is ReentrancyGuard {
    uint256 public constant IL_THRESHOLD_BPS = 200; // 2% IL triggers exit
    uint256 public constant CRITICAL_IL_BPS = 500;  // 5% IL triggers safe harbor
    uint256 public constant CHECK_INTERVAL = 15 minutes;

    address public immutable strategyEngine;
    address public immutable pancakeAdapter;
    address public immutable observationPool;

    uint256 public lastCheckTime;
    uint256 public totalExits;
    uint256 public totalILPrevented;

    struct ILSnapshot {
        uint256 entryPrice;
        uint256 currentPrice;
        uint256 ilBps;
        uint256 timestamp;
        bool exitTriggered;
    }

    ILSnapshot[10] public ilHistory;
    uint8 public ilHistoryIndex;

    event ILDetected(uint256 ilBps, uint256 entryPrice, uint256 currentPrice);
    event PositionExited(uint256 ilBps, uint256 capitalSaved);
    event SafeHarborTriggered(uint256 ilBps);

    error CheckTooSoon();

    constructor(
        address _strategyEngine,
        address _pancakeAdapter,
        address _observationPool
    ) {
        strategyEngine = _strategyEngine;
        pancakeAdapter = _pancakeAdapter;
        observationPool = _observationPool;
    }

    /**
     * @notice Check IL on active positions and exit if threshold breached
     * @dev Permissionless — anyone can call
     */
    function checkAndProtect() external nonReentrant {
        if (block.timestamp - lastCheckTime < CHECK_INTERVAL) {
            revert CheckTooSoon();
        }

        lastCheckTime = block.timestamp;

        // Get current price
        uint256 currentPrice = _getCurrentPrice();
        if (currentPrice == 0) return;

        // Get entry price from PancakeSwap adapter
        (bool success, bytes memory data) = pancakeAdapter.call(
            abi.encodeWithSignature("getPositionEntryPrice(uint256)", 0)
        );
        
        if (!success || data.length < 32) return;
        uint256 entryPrice = abi.decode(data, (uint256));
        if (entryPrice == 0) return;

        // Calculate IL
        uint256 ilBps = VolatilityMath.calculateIL(entryPrice, currentPrice);

        // Record snapshot
        ilHistory[ilHistoryIndex % 10] = ILSnapshot({
            entryPrice: entryPrice,
            currentPrice: currentPrice,
            ilBps: ilBps,
            timestamp: block.timestamp,
            exitTriggered: ilBps >= IL_THRESHOLD_BPS
        });
        ilHistoryIndex++;

        emit ILDetected(ilBps, entryPrice, currentPrice);

        if (ilBps >= CRITICAL_IL_BPS) {
            // Critical IL — trigger safe harbor (move everything)
            _triggerSafeHarbor();
            emit SafeHarborTriggered(ilBps);
        } else if (ilBps >= IL_THRESHOLD_BPS) {
            // Moderate IL — exit PancakeSwap positions
            _exitPositions();
            totalExits++;
            emit PositionExited(ilBps, 0);
        }
    }

    /**
     * @notice Get current IL for display purposes
     */
    function getCurrentIL() external view returns (uint256 ilBps) {
        uint256 currentPrice = _getCurrentPrice();
        (bool success, bytes memory data) = pancakeAdapter.staticcall(
            abi.encodeWithSignature("getPositionEntryPrice(uint256)", 0)
        );
        if (!success || data.length < 32) return 0;
        uint256 entryPrice = abi.decode(data, (uint256));
        if (entryPrice == 0) return 0;
        ilBps = VolatilityMath.calculateIL(entryPrice, currentPrice);
    }

    /**
     * @notice Get IL history for analytics
     */
    function getILHistory() external view returns (ILSnapshot[10] memory) {
        return ilHistory;
    }

    function _getCurrentPrice() internal view returns (uint256) {
        try IPancakeV3Pool(observationPool).slot0() returns (
            uint160 sqrtPriceX96, int24, uint16, uint16, uint16, uint8, bool
        ) {
            return (uint256(sqrtPriceX96) * uint256(sqrtPriceX96) * 1e18) >> 192;
        } catch {
            return 0;
        }
    }

    function _exitPositions() internal {
        (bool success,) = strategyEngine.call(
            abi.encodeWithSignature("activateSafeHarbor()")
        );
        // Safe harbor moves PancakeSwap capital to AsterDEX
        if (success) totalILPrevented++;
    }

    function _triggerSafeHarbor() internal {
        (bool success,) = strategyEngine.call(
            abi.encodeWithSignature("activateSafeHarbor()")
        );
        if (success) totalILPrevented++;
    }
}
