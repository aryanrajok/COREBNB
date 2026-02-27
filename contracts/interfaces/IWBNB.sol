// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title IWBNB
 * @notice Interface for Wrapped BNB on BNB Chain
 * @dev WBNB: 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c
 */
interface IWBNB is IERC20 {
    /// @notice Deposit BNB and receive WBNB
    function deposit() external payable;

    /// @notice Withdraw WBNB and receive BNB
    function withdraw(uint256 wad) external;
}
