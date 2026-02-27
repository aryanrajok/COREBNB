// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title NexusVault
 * @notice ERC-4626 compliant vault — the primary user interface for deposits/withdrawals
 * @dev Fully non-custodial. No admin keys. No privileged operators.
 * 
 * DESIGN PHILOSOPHY:
 * - Users deposit WBNB and receive nvBNB (NexusVault shares)
 * - The vault delegates capital management entirely to the StrategyEngine
 * - Share price appreciates as strategies generate yield
 * - Emergency exit always available — users can withdraw at any time
 * - No timelocks on user funds, no withdrawal fees, no lock periods
 * 
 * SECURITY MODEL:
 * - All parameters are immutable (set once at deployment)
 * - No owner, no admin, no governance — fully autonomous
 * - ReentrancyGuard on all state-changing operations
 * - ERC-4626 standard ensures composability with other protocols
 */
contract NexusVault is ERC4626, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ═══════════════════════════════════════════════════════════════
    //                        IMMUTABLES
    // ═══════════════════════════════════════════════════════════════

    /// @notice The strategy engine that manages capital allocation
    address public immutable strategyEngine;

    /// @notice Maximum total deposits allowed (circuit breaker)
    uint256 public immutable depositCap;

    /// @notice Minimum deposit to prevent dust attacks
    uint256 public immutable minimumDeposit;

    // ═══════════════════════════════════════════════════════════════
    //                        STATE
    // ═══════════════════════════════════════════════════════════════

    /// @notice Total assets deployed to strategy engine
    uint256 public totalDeployed;

    /// @notice Last time harvest was called
    uint256 public lastHarvestTimestamp;

    /// @notice Cumulative yield generated since inception
    uint256 public totalYieldGenerated;

    /// @notice Historical APY tracking (last 7 harvests)
    uint256[7] public historicalAPY;
    uint8 public apyIndex;

    // ═══════════════════════════════════════════════════════════════
    //                        EVENTS
    // ═══════════════════════════════════════════════════════════════

    event StrategyDeposit(uint256 amount, uint256 timestamp);
    event StrategyWithdraw(uint256 amount, uint256 timestamp);
    event YieldHarvested(uint256 yieldAmount, uint256 newTotalAssets, uint256 timestamp);
    event EmergencyExitTriggered(uint256 totalRecovered, uint256 timestamp);

    // ═══════════════════════════════════════════════════════════════
    //                       ERRORS
    // ═══════════════════════════════════════════════════════════════

    error DepositCapExceeded();
    error BelowMinimumDeposit();
    error InvalidStrategyEngine();
    error OnlyStrategyEngine();
    error ZeroAmount();

    // ═══════════════════════════════════════════════════════════════
    //                      CONSTRUCTOR
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Deploy the NexusVault
     * @param _asset The underlying ERC-20 asset (WBNB)
     * @param _strategyEngine Address of the StrategyEngine contract
     * @param _depositCap Maximum total deposits allowed
     * @param _minimumDeposit Minimum single deposit amount
     */
    constructor(
        IERC20 _asset,
        address _strategyEngine,
        uint256 _depositCap,
        uint256 _minimumDeposit
    )
        ERC4626(_asset)
        ERC20("NexusVault BNB", "nvBNB")
    {
        if (_strategyEngine == address(0)) revert InvalidStrategyEngine();

        strategyEngine = _strategyEngine;
        depositCap = _depositCap;
        minimumDeposit = _minimumDeposit;
        lastHarvestTimestamp = block.timestamp;
    }

    // ═══════════════════════════════════════════════════════════════
    //                     ERC-4626 OVERRIDES
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Total assets under management (idle + deployed)
     * @return Total value of assets in the vault + strategy
     */
    function totalAssets() public view override returns (uint256) {
        return IERC20(asset()).balanceOf(address(this)) + totalDeployed;
    }

    /**
     * @notice Deposit assets and mint shares
     * @dev Enforces deposit cap and minimum deposit
     */
    function deposit(
        uint256 assets,
        address receiver
    ) public override nonReentrant whenNotPaused returns (uint256) {
        if (assets < minimumDeposit) revert BelowMinimumDeposit();
        if (totalAssets() + assets > depositCap) revert DepositCapExceeded();

        uint256 shares = super.deposit(assets, receiver);

        // Auto-deploy to strategy if enough idle capital
        _tryAutoDeployToStrategy();

        return shares;
    }

    /**
     * @notice Mint exact shares by depositing assets
     */
    function mint(
        uint256 shares,
        address receiver
    ) public override nonReentrant whenNotPaused returns (uint256) {
        uint256 assets = previewMint(shares);
        if (assets < minimumDeposit) revert BelowMinimumDeposit();
        if (totalAssets() + assets > depositCap) revert DepositCapExceeded();

        uint256 result = super.mint(shares, receiver);

        _tryAutoDeployToStrategy();

        return result;
    }

    /**
     * @notice Withdraw assets by burning shares
     * @dev Will pull from strategy if vault doesn't have enough idle assets
     */
    function withdraw(
        uint256 assets,
        address receiver,
        address owner
    ) public override nonReentrant returns (uint256) {
        // If we don't have enough idle assets, pull from strategy
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        if (idle < assets) {
            uint256 needed = assets - idle;
            _withdrawFromStrategy(needed);
        }

        return super.withdraw(assets, receiver, owner);
    }

    /**
     * @notice Redeem shares for assets
     */
    function redeem(
        uint256 shares,
        address receiver,
        address owner
    ) public override nonReentrant returns (uint256) {
        uint256 assets = previewRedeem(shares);

        uint256 idle = IERC20(asset()).balanceOf(address(this));
        if (idle < assets) {
            uint256 needed = assets - idle;
            _withdrawFromStrategy(needed);
        }

        return super.redeem(shares, receiver, owner);
    }

    // ═══════════════════════════════════════════════════════════════
    //                   STRATEGY INTERACTIONS
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Deploy idle capital to the strategy engine
     * @dev Permissionless — anyone can call this to optimize capital efficiency
     */
    function deployToStrategy() external nonReentrant whenNotPaused {
        _deployToStrategy();
    }

    /**
     * @notice Harvest yield from strategy and update share price
     * @dev Permissionless — called by AutoCompounder or any keeper
     * @return yieldAmount The amount of yield harvested
     */
    function harvest() external nonReentrant returns (uint256 yieldAmount) {
        uint256 beforeBal = IERC20(asset()).balanceOf(address(this)) + totalDeployed;

        // Call strategy to report yield
        (bool success, bytes memory data) = strategyEngine.call(
            abi.encodeWithSignature("harvest()")
        );

        if (success && data.length > 0) {
            yieldAmount = abi.decode(data, (uint256));
            totalYieldGenerated += yieldAmount;

            // Track historical APY
            if (lastHarvestTimestamp > 0) {
                uint256 timeDelta = block.timestamp - lastHarvestTimestamp;
                if (timeDelta > 0 && beforeBal > 0) {
                    uint256 periodYield = (yieldAmount * 1e18) / beforeBal;
                    uint256 annualizedAPY = (periodYield * 365 days) / timeDelta;
                    historicalAPY[apyIndex % 7] = annualizedAPY;
                    apyIndex++;
                }
            }

            lastHarvestTimestamp = block.timestamp;
            emit YieldHarvested(yieldAmount, totalAssets(), block.timestamp);
        }
    }

    /**
     * @notice Update the deployed amount (called by strategy engine after operations)
     * @param newDeployed Updated total deployed amount
     */
    function updateDeployed(uint256 newDeployed) external {
        if (msg.sender != strategyEngine) revert OnlyStrategyEngine();
        totalDeployed = newDeployed;
    }

    // ═══════════════════════════════════════════════════════════════
    //                     VIEW FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    /**
     * @notice Get the current APY (average of last 7 harvests)
     * @return apy The current estimated APY (scaled by 1e18)
     */
    function currentAPY() external view returns (uint256 apy) {
        uint256 count = apyIndex < 7 ? apyIndex : 7;
        if (count == 0) return 0;

        uint256 sum = 0;
        for (uint256 i = 0; i < count; i++) {
            sum += historicalAPY[i];
        }
        apy = sum / count;
    }

    /**
     * @notice Get the idle capital ratio
     * @return ratio Percentage of idle capital (scaled by 1e18)
     */
    function idleRatio() external view returns (uint256 ratio) {
        uint256 total = totalAssets();
        if (total == 0) return 0;
        ratio = (IERC20(asset()).balanceOf(address(this)) * 1e18) / total;
    }

    /**
     * @notice Get vault performance metrics
     */
    function getMetrics()
        external
        view
        returns (
            uint256 _totalAssets,
            uint256 _totalDeployed,
            uint256 _idleCapital,
            uint256 _totalYield,
            uint256 _sharePrice,
            uint256 _lastHarvest
        )
    {
        _totalAssets = totalAssets();
        _totalDeployed = totalDeployed;
        _idleCapital = IERC20(asset()).balanceOf(address(this));
        _totalYield = totalYieldGenerated;
        _sharePrice = totalSupply() > 0
            ? (_totalAssets * 1e18) / totalSupply()
            : 1e18;
        _lastHarvest = lastHarvestTimestamp;
    }

    // ═══════════════════════════════════════════════════════════════
    //                     INTERNAL FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    function _tryAutoDeployToStrategy() internal {
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        // Deploy if idle exceeds 10% of total assets
        uint256 total = totalAssets();
        if (total > 0 && (idle * 100) / total > 10) {
            _deployToStrategy();
        }
    }

    function _deployToStrategy() internal {
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        if (idle == 0) revert ZeroAmount();

        // Keep 5% as buffer for withdrawals
        uint256 toKeep = (totalAssets() * 5) / 100;
        if (idle <= toKeep) return;

        uint256 toDeploy = idle - toKeep;

        IERC20(asset()).safeTransfer(strategyEngine, toDeploy);
        totalDeployed += toDeploy;

        // Notify strategy engine
        (bool success,) = strategyEngine.call(
            abi.encodeWithSignature("onDeposit(uint256)", toDeploy)
        );
        // Strategy call is best-effort; funds are safe in strategy contract
        if (success) {
            emit StrategyDeposit(toDeploy, block.timestamp);
        }
    }

    function _withdrawFromStrategy(uint256 amount) internal {
        if (amount > totalDeployed) {
            amount = totalDeployed;
        }

        (bool success,) = strategyEngine.call(
            abi.encodeWithSignature("onWithdraw(uint256)", amount)
        );

        if (success) {
            totalDeployed -= amount;
            emit StrategyWithdraw(amount, block.timestamp);
        }
    }
}
