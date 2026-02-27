// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IAsterDEXMinting
 * @notice Interface for AsterDEX Earn minting contracts (asBNB and USDF)
 * @dev asBNB Minting: 0x2F31ab8950c50080E77999fa456372f276952fD8
 *      USDF Minting: 0xC271fc70dD9E678ac1AB632f797894fe4BE2C345
 */
interface IAsterDEXMinting {
    /// @notice Mint asBNB/USDF by depositing the underlying asset
    /// @param amount The amount of underlying to deposit
    /// @return mintedAmount The amount of asBNB/USDF minted
    function mint(uint256 amount) external payable returns (uint256 mintedAmount);

    /// @notice Redeem asBNB/USDF for underlying asset
    /// @param amount The amount of asBNB/USDF to redeem
    /// @return redeemedAmount The amount of underlying returned
    function redeem(uint256 amount) external returns (uint256 redeemedAmount);

    /// @notice Get the current exchange rate
    /// @return rate The exchange rate (scaled by 1e18)
    function exchangeRate() external view returns (uint256 rate);

    /// @notice Get the total value locked in the minting contract
    /// @return tvl The total value locked
    function totalValueLocked() external view returns (uint256 tvl);

    /// @notice Get the current APY
    /// @return apy The annual percentage yield (scaled by 1e18)
    function currentAPY() external view returns (uint256 apy);
}
