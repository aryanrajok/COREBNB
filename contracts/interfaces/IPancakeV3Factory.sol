// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IPancakeV3Factory
 * @notice Interface for PancakeSwap V3 Factory
 * @dev Factory: 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865
 */
interface IPancakeV3Factory {
    /// @notice Returns the pool address for a given pair of tokens and a fee
    function getPool(
        address tokenA,
        address tokenB,
        uint24 fee
    ) external view returns (address pool);

    /// @notice Creates a pool for the given two tokens and fee
    function createPool(
        address tokenA,
        address tokenB,
        uint24 fee
    ) external returns (address pool);

    /// @notice Returns the current owner of the factory
    function owner() external view returns (address);

    /// @notice Returns the tick spacing for a given fee amount
    function feeAmountTickSpacing(uint24 fee) external view returns (int24);
}
