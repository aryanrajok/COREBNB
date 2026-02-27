// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/INonfungiblePositionManager.sol";
import "../interfaces/IPancakeV3Pool.sol";
import "../interfaces/IPancakeV3Factory.sol";
import "../interfaces/IWBNB.sol";

/**
 * @title PancakeSwapAdapter
 * @notice Manages concentrated liquidity positions on PancakeSwap V3
 * @dev Aggressive yield strategy — higher returns but IL risk.
 */
contract PancakeSwapAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public constant POSITION_MANAGER = 0x46A15B0b27311cedF172AB29E4f4766fbE7F4364;
    address public constant V3_FACTORY = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
    address public constant WBNB = 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c;

    address public immutable strategyEngine;
    address public immutable pairedToken; // e.g., USDT or USDC
    uint24 public immutable poolFee;

    struct Position {
        uint256 tokenId;
        int24 tickLower;
        int24 tickUpper;
        uint128 liquidity;
        uint256 entryPrice;
        uint256 depositedAmount;
        uint256 timestamp;
    }

    Position[] public positions;
    uint256 public totalDeposited;
    uint256 public totalFees;

    event LPCreated(uint256 tokenId, uint128 liquidity, uint256 amount);
    event LPRemoved(uint256 tokenId, uint256 amount0, uint256 amount1);
    event FeesCollected(uint256 tokenId, uint256 amount0, uint256 amount1);

    error OnlyStrategyEngine();

    modifier onlyStrategy() {
        if (msg.sender != strategyEngine) revert OnlyStrategyEngine();
        _;
    }

    constructor(address _strategyEngine, address _pairedToken, uint24 _poolFee) {
        strategyEngine = _strategyEngine;
        pairedToken = _pairedToken;
        poolFee = _poolFee;
    }

    function deposit(uint256 amount) external onlyStrategy nonReentrant {
        // Split amount for dual-sided LP
        uint256 half = amount / 2;
        uint256 otherHalf = amount - half;

        // Approve tokens
        IERC20(WBNB).approve(POSITION_MANAGER, half);
        IERC20(pairedToken).approve(POSITION_MANAGER, otherHalf);

        // Get current tick for range calculation
        address pool = IPancakeV3Factory(V3_FACTORY).getPool(WBNB, pairedToken, poolFee);
        (, int24 currentTick,,,,,) = IPancakeV3Pool(pool).slot0();
        int24 spacing = IPancakeV3Pool(pool).tickSpacing();

        // Set range: +/- 10 tick spacings from current (concentrated)
        int24 tickLower = ((currentTick - 10 * spacing) / spacing) * spacing;
        int24 tickUpper = ((currentTick + 10 * spacing) / spacing) * spacing;

        // Create position
        (address token0, address token1) = WBNB < pairedToken
            ? (WBNB, pairedToken)
            : (pairedToken, WBNB);
        (uint256 a0, uint256 a1) = WBNB < pairedToken
            ? (half, otherHalf)
            : (otherHalf, half);

        INonfungiblePositionManager.MintParams memory params = INonfungiblePositionManager.MintParams({
            token0: token0,
            token1: token1,
            fee: poolFee,
            tickLower: tickLower,
            tickUpper: tickUpper,
            amount0Desired: a0,
            amount1Desired: a1,
            amount0Min: 0,
            amount1Min: 0,
            recipient: address(this),
            deadline: block.timestamp + 300
        });

        (uint256 tokenId, uint128 liquidity,,) = INonfungiblePositionManager(POSITION_MANAGER).mint(params);

        // Get entry price
        (uint160 sqrtPriceX96,,,,,,) = IPancakeV3Pool(pool).slot0();
        uint256 entryPrice = uint256(sqrtPriceX96) * uint256(sqrtPriceX96) / (1 << 192);

        positions.push(Position({
            tokenId: tokenId,
            tickLower: tickLower,
            tickUpper: tickUpper,
            liquidity: liquidity,
            entryPrice: entryPrice,
            depositedAmount: amount,
            timestamp: block.timestamp
        }));

        totalDeposited += amount;
        emit LPCreated(tokenId, liquidity, amount);
    }

    function withdraw(uint256 amount, address recipient) external onlyStrategy nonReentrant {
        uint256 remaining = amount;

        // Remove positions LIFO (last in, first out)
        while (remaining > 0 && positions.length > 0) {
            Position storage pos = positions[positions.length - 1];

            // Decrease liquidity
            INonfungiblePositionManager(POSITION_MANAGER).decreaseLiquidity(
                INonfungiblePositionManager.DecreaseLiquidityParams({
                    tokenId: pos.tokenId,
                    liquidity: pos.liquidity,
                    amount0Min: 0,
                    amount1Min: 0,
                    deadline: block.timestamp + 300
                })
            );

            // Collect tokens
            (uint256 amt0, uint256 amt1) = INonfungiblePositionManager(POSITION_MANAGER).collect(
                INonfungiblePositionManager.CollectParams({
                    tokenId: pos.tokenId,
                    recipient: address(this),
                    amount0Max: type(uint128).max,
                    amount1Max: type(uint128).max
                })
            );

            // Burn the position NFT
            INonfungiblePositionManager(POSITION_MANAGER).burn(pos.tokenId);

            uint256 recovered = amt0 + amt1; // simplified
            remaining = remaining > recovered ? remaining - recovered : 0;

            emit LPRemoved(pos.tokenId, amt0, amt1);
            positions.pop();
        }

        // Transfer WBNB to recipient
        uint256 wbnbBal = IERC20(WBNB).balanceOf(address(this));
        if (wbnbBal > 0) {
            uint256 toSend = wbnbBal > amount ? amount : wbnbBal;
            IERC20(WBNB).safeTransfer(recipient, toSend);
        }

        totalDeposited = totalDeposited > amount ? totalDeposited - amount : 0;
    }

    function harvest() external onlyStrategy nonReentrant returns (uint256 yieldAmount) {
        for (uint256 i = 0; i < positions.length; i++) {
            (uint256 amt0, uint256 amt1) = INonfungiblePositionManager(POSITION_MANAGER).collect(
                INonfungiblePositionManager.CollectParams({
                    tokenId: positions[i].tokenId,
                    recipient: address(this),
                    amount0Max: type(uint128).max,
                    amount1Max: type(uint128).max
                })
            );
            yieldAmount += amt0 + amt1;
            totalFees += amt0 + amt1;
            emit FeesCollected(positions[i].tokenId, amt0, amt1);
        }
    }

    function getPositionCount() external view returns (uint256) {
        return positions.length;
    }

    function getPositionEntryPrice(uint256 index) external view returns (uint256) {
        require(index < positions.length, "Invalid index");
        return positions[index].entryPrice;
    }

    receive() external payable {}
}
