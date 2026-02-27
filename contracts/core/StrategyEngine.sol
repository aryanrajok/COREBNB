// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../libraries/VolatilityMath.sol";

/**
 * @title StrategyEngine
 * @notice The brain of NexusYield — manages capital allocation between AsterDEX and PancakeSwap
 * @dev Fully autonomous. No admin keys. All allocation decisions are algorithmic.
 * 
 * STRATEGY LOGIC:
 * 1. Receives capital from NexusVault
 * 2. Queries RiskEngine for current volatility/risk score
 * 3. Allocates capital: low risk → more to PancakeSwap LP, high risk → more to AsterDEX
 * 4. Monitors positions and rebalances when allocation drifts >5%
 * 5. Triggers IL Shield when impermanent loss exceeds threshold
 * 
 * ALLOCATION MODEL:
 * - Risk Score 0 (calm):   30% AsterDEX, 70% PancakeSwap LP
 * - Risk Score 50 (moderate): 65% AsterDEX, 35% PancakeSwap LP
 * - Risk Score 100 (extreme): 100% AsterDEX, 0% PancakeSwap LP (safe harbor)
 */
contract StrategyEngine is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ═══════════════════════════════════════════════════════════════
    //                        CONSTANTS
    // ═══════════════════════════════════════════════════════════════

    uint256 public constant BPS = 10000;
    uint256 public constant REBALANCE_THRESHOLD = 500; // 5% drift triggers rebalance
    uint256 public constant MIN_REBALANCE_INTERVAL = 1 hours;
    uint256 public constant PRECISION = 1e18;

    // ═══════════════════════════════════════════════════════════════
    //                        IMMUTABLES
    // ═══════════════════════════════════════════════════════════════

    /// @notice The vault that sends capital
    address public immutable vault;

    /// @notice The underlying asset (WBNB)
    IERC20 public immutable asset;

    /// @notice AsterDEX adapter for yield generation
    address public immutable asterAdapter;

    /// @notice PancakeSwap adapter for LP management
    address public immutable pancakeAdapter;

    /// @notice Risk engine for volatility assessment
    address public immutable riskEngine;

    /// @notice IL Shield for position protection
    address public immutable ilShield;

    /// @notice Auto-compounder contract
    address public immutable autoCompounder;

    // ═══════════════════════════════════════════════════════════════
    //                          STATE
    // ═══════════════════════════════════════════════════════════════

    /// @notice Current allocation to AsterDEX (in BPS)
    uint256 public asterAllocation;

    /// @notice Current allocation to PancakeSwap (in BPS)
    uint256 public pancakeAllocation;

    /// @notice Capital deployed to AsterDEX
    uint256 public asterDeployed;

    /// @notice Capital deployed to PancakeSwap
    uint256 public pancakeDeployed;

    /// @notice Last rebalance timestamp
    uint256 public lastRebalance;

    /// @notice Total number of rebalances performed
    uint256 public rebalanceCount;

    /// @notice Whether the system is in safe harbor mode (100% AsterDEX)
    bool public safeHarborActive;

    /// @notice Cumulative yield from AsterDEX
    uint256 public asterYield;

    /// @notice Cumulative yield from PancakeSwap
    uint256 public pancakeYield;

    // ═══════════════════════════════════════════════════════════════
    //                          STRUCTS
    // ═══════════════════════════════════════════════════════════════

    struct AllocationSnapshot {
        uint256 asterBps;
        uint256 pancakeBps;
        uint256 riskScore;
        uint256 timestamp;
    }

    /// @notice History of allocation changes
    AllocationSnapshot[20] public allocationHistory;
    uint8 public historyIndex;

    // ═══════════════════════════════════════════════════════════════
    //                          EVENTS
    // ═══════════════════════════════════════════════════════════════

    event CapitalReceived(uint256 amount, uint256 timestamp);
    event CapitalReturned(uint256 amount, uint256 timestamp);
    event Rebalanced(
        uint256 asterBps,
        uint256 pancakeBps,
        uint256 riskScore,
        uint256 timestamp
    );
    event SafeHarborActivated(uint256 capitalMoved, uint256 timestamp);
    event SafeHarborDeactivated(uint256 timestamp);
    event YieldCaptured(
        uint256 asterYield,
        uint256 pancakeYield,
        uint256 timestamp
    );

    // ═══════════════════════════════════════════════════════════════
    //                          ERRORS
    // ═══════════════════════════════════════════════════════════════

    error OnlyVault();
    error OnlyAuthorizedModule();
    error RebalanceTooSoon();
    error InsufficientBalance();

    // ═══════════════════════════════════════════════════════════════
    //                       MODIFIERS
    // ═══════════════════════════════════════════════════════════════

    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault();
        _;
    }

    modifier onlyModule() {
        if (
            msg.sender != vault &&
            msg.sender != asterAdapter &&
            msg.sender != pancakeAdapter &&
            msg.sender != riskEngine &&
            msg.sender != ilShield &&
            msg.sender != autoCompounder
        ) revert OnlyAuthorizedModule();
        _;
    }

    // ═══════════════════════════════════════════════════════════════
    //                      CONSTRUCTOR
    // ═══════════════════════════════════════════════════════════════

    constructor(
        address _vault,
        address _asset,
        address _asterAdapter,
        address _pancakeAdapter,
        address _riskEngine,
        address _ilShield,
        address _autoCompounder
    ) {
        vault = _vault;
        asset = IERC20(_asset);
        asterAdapter = _asterAdapter;
        pancakeAdapter = _pancakeAdapter;
        riskEngine = _riskEngine;
        ilShield = _ilShield;
        autoCompounder = _autoCompounder;

        // Default allocation: 50/50 until first risk assessment
        asterAllocation = 5000;
        pancakeAllocation = 5000;
        lastRebalance = block.timestamp;
    }

    // ═══════════════════════════════════════════════════════════════
    //                    VAULT INTERACTIONS
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Receive capital from vault and deploy to strategies
     * @param amount Amount of assets received
     */
    function onDeposit(uint256 amount) external onlyVault nonReentrant {
        emit CapitalReceived(amount, block.timestamp);

        // Assess risk and determine allocation
        uint256 riskScore = _getRiskScore();
        (uint256 safeBps, uint256 aggressiveBps) = VolatilityMath.riskToAllocation(riskScore);

        // Update target allocation
        asterAllocation = safeBps;
        pancakeAllocation = aggressiveBps;

        // Deploy capital according to allocation
        uint256 toAster = (amount * safeBps) / BPS;
        uint256 toPancake = amount - toAster;

        if (toAster > 0) {
            _deployToAster(toAster);
        }
        if (toPancake > 0) {
            _deployToPancake(toPancake);
        }

        _recordAllocation(safeBps, aggressiveBps, riskScore);
    }

    /**
     * @notice Return capital to vault for user withdrawal
     * @param amount Amount requested
     */
    function onWithdraw(uint256 amount) external onlyVault nonReentrant {
        uint256 totalCapital = asterDeployed + pancakeDeployed;
        if (amount > totalCapital) {
            amount = totalCapital;
        }

        // Withdraw proportionally from both strategies
        uint256 fromAster;
        uint256 fromPancake;

        if (totalCapital > 0) {
            fromAster = (amount * asterDeployed) / totalCapital;
            fromPancake = amount - fromAster;
        }

        if (fromPancake > 0 && pancakeDeployed >= fromPancake) {
            _withdrawFromPancake(fromPancake);
        } else if (fromPancake > 0) {
            // PancakeSwap doesn't have enough, take more from AsterDEX
            fromAster += fromPancake;
            fromPancake = 0;
        }

        if (fromAster > 0) {
            _withdrawFromAster(fromAster);
        }

        // Transfer back to vault
        uint256 bal = asset.balanceOf(address(this));
        if (bal >= amount) {
            asset.safeTransfer(vault, amount);
        } else {
            asset.safeTransfer(vault, bal);
        }

        emit CapitalReturned(amount, block.timestamp);
    }

    // ═══════════════════════════════════════════════════════════════
    //                     AUTONOMOUS OPERATIONS
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Rebalance capital allocation based on current risk
     * @dev Permissionless — anyone can trigger this (gas incentivized by AutoCompounder)
     */
    function rebalance() external nonReentrant {
        if (block.timestamp - lastRebalance < MIN_REBALANCE_INTERVAL) {
            revert RebalanceTooSoon();
        }

        uint256 riskScore = _getRiskScore();
        (uint256 targetSafe, uint256 targetAggressive) = VolatilityMath.riskToAllocation(riskScore);

        uint256 totalCapital = asterDeployed + pancakeDeployed;
        if (totalCapital == 0) return;

        uint256 currentSafeBps = (asterDeployed * BPS) / totalCapital;

        // Only rebalance if drift exceeds threshold
        uint256 drift;
        if (currentSafeBps > targetSafe) {
            drift = currentSafeBps - targetSafe;
        } else {
            drift = targetSafe - currentSafeBps;
        }

        if (drift < REBALANCE_THRESHOLD) return;

        // Execute rebalance
        uint256 targetAsterAmount = (totalCapital * targetSafe) / BPS;
        uint256 targetPancakeAmount = totalCapital - targetAsterAmount;

        if (targetAsterAmount > asterDeployed) {
            // Move from Pancake to Aster
            uint256 moveAmount = targetAsterAmount - asterDeployed;
            _withdrawFromPancake(moveAmount);
            _deployToAster(moveAmount);
        } else if (targetPancakeAmount > pancakeDeployed) {
            // Move from Aster to Pancake
            uint256 moveAmount = targetPancakeAmount - pancakeDeployed;
            _withdrawFromAster(moveAmount);
            _deployToPancake(moveAmount);
        }

        asterAllocation = targetSafe;
        pancakeAllocation = targetAggressive;
        lastRebalance = block.timestamp;
        rebalanceCount++;

        _recordAllocation(targetSafe, targetAggressive, riskScore);

        emit Rebalanced(targetSafe, targetAggressive, riskScore, block.timestamp);
    }

    /**
     * @notice Activate safe harbor — move everything to AsterDEX
     * @dev Called by RiskEngine or ILShield when extreme conditions detected
     */
    function activateSafeHarbor() external onlyModule nonReentrant {
        if (safeHarborActive) return;

        uint256 pancakeAmount = pancakeDeployed;
        if (pancakeAmount > 0) {
            _withdrawFromPancake(pancakeAmount);
            _deployToAster(pancakeAmount);
        }

        safeHarborActive = true;
        asterAllocation = BPS;
        pancakeAllocation = 0;

        emit SafeHarborActivated(pancakeAmount, block.timestamp);
    }

    /**
     * @notice Deactivate safe harbor and return to normal allocation
     * @dev Only possible when risk score drops below safe threshold
     */
    function deactivateSafeHarbor() external nonReentrant {
        if (!safeHarborActive) return;

        uint256 riskScore = _getRiskScore();
        // Only deactivate if risk has dropped significantly (below 30)
        require(riskScore < 30, "Risk still elevated");

        safeHarborActive = false;

        // Rebalance to normal allocation
        (uint256 targetSafe, uint256 targetAggressive) = VolatilityMath.riskToAllocation(riskScore);
        uint256 totalCapital = asterDeployed;
        uint256 toPancake = (totalCapital * targetAggressive) / BPS;

        if (toPancake > 0) {
            _withdrawFromAster(toPancake);
            _deployToPancake(toPancake);
        }

        asterAllocation = targetSafe;
        pancakeAllocation = targetAggressive;
        lastRebalance = block.timestamp;

        emit SafeHarborDeactivated(block.timestamp);
    }

    /**
     * @notice Harvest yield from all strategies
     * @dev Called by vault or AutoCompounder
     * @return totalYield Combined yield from all strategies
     */
    function harvest() external nonReentrant returns (uint256 totalYield) {
        uint256 asterYieldAmount = _harvestAster();
        uint256 pancakeYieldAmount = _harvestPancake();

        totalYield = asterYieldAmount + pancakeYieldAmount;

        asterYield += asterYieldAmount;
        pancakeYield += pancakeYieldAmount;

        emit YieldCaptured(asterYieldAmount, pancakeYieldAmount, block.timestamp);
    }

    // ═══════════════════════════════════════════════════════════════
    //                      VIEW FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Get the total capital under management
     */
    function totalCapital() external view returns (uint256) {
        return asterDeployed + pancakeDeployed + asset.balanceOf(address(this));
    }

    /**
     * @notice Get current strategy metrics
     */
    function getStrategyMetrics()
        external
        view
        returns (
            uint256 _asterDeployed,
            uint256 _pancakeDeployed,
            uint256 _asterAllocation,
            uint256 _pancakeAllocation,
            uint256 _rebalanceCount,
            bool _safeHarbor,
            uint256 _asterYield,
            uint256 _pancakeYield
        )
    {
        _asterDeployed = asterDeployed;
        _pancakeDeployed = pancakeDeployed;
        _asterAllocation = asterAllocation;
        _pancakeAllocation = pancakeAllocation;
        _rebalanceCount = rebalanceCount;
        _safeHarbor = safeHarborActive;
        _asterYield = asterYield;
        _pancakeYield = pancakeYield;
    }

    /**
     * @notice Get allocation history
     */
    function getAllocationHistory()
        external
        view
        returns (AllocationSnapshot[20] memory)
    {
        return allocationHistory;
    }

    // ═══════════════════════════════════════════════════════════════
    //                    INTERNAL FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    function _getRiskScore() internal returns (uint256) {
        (bool success, bytes memory data) = riskEngine.call(
            abi.encodeWithSignature("getRiskScore()")
        );
        if (success && data.length >= 32) {
            return abi.decode(data, (uint256));
        }
        return 50; // Default to moderate risk if oracle fails
    }

    function _deployToAster(uint256 amount) internal {
        asset.safeTransfer(asterAdapter, amount);
        (bool success,) = asterAdapter.call(
            abi.encodeWithSignature("deposit(uint256)", amount)
        );
        if (success) {
            asterDeployed += amount;
        }
    }

    function _deployToPancake(uint256 amount) internal {
        asset.safeTransfer(pancakeAdapter, amount);
        (bool success,) = pancakeAdapter.call(
            abi.encodeWithSignature("deposit(uint256)", amount)
        );
        if (success) {
            pancakeDeployed += amount;
        }
    }

    function _withdrawFromAster(uint256 amount) internal {
        (bool success,) = asterAdapter.call(
            abi.encodeWithSignature("withdraw(uint256,address)", amount, address(this))
        );
        if (success) {
            asterDeployed = asterDeployed > amount ? asterDeployed - amount : 0;
        }
    }

    function _withdrawFromPancake(uint256 amount) internal {
        (bool success,) = pancakeAdapter.call(
            abi.encodeWithSignature("withdraw(uint256,address)", amount, address(this))
        );
        if (success) {
            pancakeDeployed = pancakeDeployed > amount ? pancakeDeployed - amount : 0;
        }
    }

    function _harvestAster() internal returns (uint256) {
        (bool success, bytes memory data) = asterAdapter.call(
            abi.encodeWithSignature("harvest()")
        );
        if (success && data.length >= 32) {
            return abi.decode(data, (uint256));
        }
        return 0;
    }

    function _harvestPancake() internal returns (uint256) {
        (bool success, bytes memory data) = pancakeAdapter.call(
            abi.encodeWithSignature("harvest()")
        );
        if (success && data.length >= 32) {
            return abi.decode(data, (uint256));
        }
        return 0;
    }

    function _recordAllocation(
        uint256 safeBps,
        uint256 aggressiveBps,
        uint256 riskScore
    ) internal {
        allocationHistory[historyIndex % 20] = AllocationSnapshot({
            asterBps: safeBps,
            pancakeBps: aggressiveBps,
            riskScore: riskScore,
            timestamp: block.timestamp
        });
        historyIndex++;
    }
}
