// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title AutoCompounder
 * @notice Permissionless auto-compound — anyone can trigger and earn a bounty
 * @dev No keepers, no off-chain bots, no multisig. Pure on-chain incentives.
 *
 * MECHANISM:
 * 1. Anyone calls compound()
 * 2. Contract harvests yield from all strategies
 * 3. Yield is re-deployed back into the StrategyEngine
 * 4. Caller earns a bounty (0.5% of compounded amount)
 * 5. No minimum yield threshold — even small compounds are incentivized
 *
 * FREQUENCY CONTROL:
 * - Minimum 30 minutes between compounds (prevents gas waste)
 * - No maximum — market will find optimal frequency via bounty incentives
 */
contract AutoCompounder is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant BOUNTY_BPS = 50;      // 0.5% bounty
    uint256 public constant MIN_COMPOUND_INTERVAL = 30 minutes;
    uint256 public constant BPS = 10000;

    address public immutable vault;
    address public immutable strategyEngine;
    address public immutable riskEngine;
    address public immutable ilShield;
    IERC20 public immutable asset;

    uint256 public lastCompoundTime;
    uint256 public totalCompounded;
    uint256 public totalBounties;
    uint256 public compoundCount;

    struct CompoundRecord {
        address caller;
        uint256 yieldAmount;
        uint256 bounty;
        uint256 timestamp;
    }

    CompoundRecord[20] public compoundHistory;
    uint8 public historyIndex;

    event Compounded(
        address indexed caller,
        uint256 yieldAmount,
        uint256 bounty,
        uint256 timestamp
    );
    event ObservationTriggered(address indexed caller, uint256 timestamp);

    error CompoundTooSoon();
    error NoYieldToCompound();

    constructor(
        address _vault,
        address _strategyEngine,
        address _riskEngine,
        address _ilShield,
        address _asset
    ) {
        vault = _vault;
        strategyEngine = _strategyEngine;
        riskEngine = _riskEngine;
        ilShield = _ilShield;
        asset = IERC20(_asset);
    }

    /**
     * @notice Compound all yields and earn a bounty
     * @dev Permissionless — anyone can call. The caller pays gas but earns bounty.
     * Also triggers risk observation and IL check for system health.
     */
    function compound() external nonReentrant {
        if (block.timestamp - lastCompoundTime < MIN_COMPOUND_INTERVAL) {
            revert CompoundTooSoon();
        }

        // Step 1: Trigger risk observation (keeps risk engine updated)
        _triggerObservation();

        // Step 2: Check IL protection
        _checkILProtection();

        // Step 3: Harvest yield from vault
        (bool harvestSuccess, bytes memory harvestData) = vault.call(
            abi.encodeWithSignature("harvest()")
        );

        uint256 yieldAmount;
        if (harvestSuccess && harvestData.length >= 32) {
            yieldAmount = abi.decode(harvestData, (uint256));
        }

        if (yieldAmount == 0) revert NoYieldToCompound();

        // Step 4: Calculate bounty
        uint256 bounty = (yieldAmount * BOUNTY_BPS) / BPS;
        uint256 toRecompound = yieldAmount - bounty;

        // Step 5: Pay bounty to caller
        if (bounty > 0 && asset.balanceOf(address(this)) >= bounty) {
            asset.safeTransfer(msg.sender, bounty);
        }

        // Step 6: Re-deploy compounded yield
        if (toRecompound > 0 && asset.balanceOf(address(this)) >= toRecompound) {
            asset.safeTransfer(strategyEngine, toRecompound);
            (bool success,) = strategyEngine.call(
                abi.encodeWithSignature("onDeposit(uint256)", toRecompound)
            );
            if (success) {
                totalCompounded += toRecompound;
            }
        }

        // Record
        lastCompoundTime = block.timestamp;
        totalBounties += bounty;
        compoundCount++;

        compoundHistory[historyIndex % 20] = CompoundRecord({
            caller: msg.sender,
            yieldAmount: yieldAmount,
            bounty: bounty,
            timestamp: block.timestamp
        });
        historyIndex++;

        emit Compounded(msg.sender, yieldAmount, bounty, block.timestamp);
    }

    /**
     * @notice Check if compound is profitable (for potential callers)
     * @return profitable Whether compound would yield bounty
     * @return estimatedBounty Estimated bounty amount
     */
    function isCompoundProfitable()
        external
        view
        returns (bool profitable, uint256 estimatedBounty)
    {
        if (block.timestamp - lastCompoundTime < MIN_COMPOUND_INTERVAL) {
            return (false, 0);
        }
        // Estimation would require simulating the harvest
        // For now, return true if enough time has passed
        return (true, 0);
    }

    /**
     * @notice Get compound history
     */
    function getCompoundHistory() external view returns (CompoundRecord[20] memory) {
        return compoundHistory;
    }

    /**
     * @notice Get compounder metrics
     */
    function getMetrics()
        external
        view
        returns (
            uint256 _totalCompounded,
            uint256 _totalBounties,
            uint256 _compoundCount,
            uint256 _lastCompound,
            uint256 _timeSinceCompound
        )
    {
        _totalCompounded = totalCompounded;
        _totalBounties = totalBounties;
        _compoundCount = compoundCount;
        _lastCompound = lastCompoundTime;
        _timeSinceCompound = block.timestamp - lastCompoundTime;
    }

    function _triggerObservation() internal {
        // Best-effort: if it reverts, compound continues
        try this._callObserve() {} catch {}
    }

    function _callObserve() external {
        require(msg.sender == address(this), "internal only");
        (bool success,) = riskEngine.call(
            abi.encodeWithSignature("observe()")
        );
        if (success) {
            emit ObservationTriggered(msg.sender, block.timestamp);
        }
    }

    function _checkILProtection() internal {
        // Best-effort
        (bool success,) = ilShield.call(
            abi.encodeWithSignature("checkAndProtect()")
        );
        // IL check is best-effort; compound continues regardless
    }
}
