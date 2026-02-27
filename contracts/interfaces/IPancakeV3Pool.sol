// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IPancakeV3Pool
 * @notice Interface for PancakeSwap V3 pool contracts
 */
interface IPancakeV3Pool {
    /// @notice The first token of the pool sorted by address
    function token0() external view returns (address);

    /// @notice The second token of the pool sorted by address
    function token1() external view returns (address);

    /// @notice The pool's fee in hundredths of a bip (1e-6)
    function fee() external view returns (uint24);

    /// @notice The pool tick spacing
    function tickSpacing() external view returns (int24);

    /// @notice The maximum liquidity per tick
    function maxLiquidityPerTick() external view returns (uint128);

    /// @notice The current price, tick, and liquidity
    function slot0()
        external
        view
        returns (
            uint160 sqrtPriceX96,
            int24 tick,
            uint16 observationIndex,
            uint16 observationCardinality,
            uint16 observationCardinalityNext,
            uint8 feeProtocol,
            bool unlocked
        );

    /// @notice The pool's current liquidity
    function liquidity() external view returns (uint128);

    /// @notice Oracle observations
    function observations(uint256 index)
        external
        view
        returns (
            uint32 blockTimestamp,
            int56 tickCumulative,
            uint160 secondsPerLiquidityCumulativeX128,
            bool initialized
        );

    /// @notice Returns cumulative tick and liquidity values
    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (
            int56[] memory tickCumulatives,
            uint160[] memory secondsPerLiquidityCumulativeX128s
        );

    /// @notice Swap tokens
    function swap(
        address recipient,
        bool zeroForOne,
        int256 amountSpecified,
        uint160 sqrtPriceLimitX96,
        bytes calldata data
    ) external returns (int256 amount0, int256 amount1);
}
