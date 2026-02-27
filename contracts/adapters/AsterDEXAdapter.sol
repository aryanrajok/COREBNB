// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IAsterDEXMinting.sol";
import "../interfaces/IWBNB.sol";

/**
 * @title AsterDEXAdapter
 * @notice Adapter for AsterDEX Earn — mints asBNB for baseline yield
 * @dev Primary yield source and safe harbor for the protocol.
 */
contract AsterDEXAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public constant ASBNB_MINTING = 0x2F31ab8950c50080E77999fa456372f276952fD8;
    address public constant ASBNB_TOKEN = 0x77734e70b6E88b4d82fE632a168EDf6e700912b6;
    address public constant WBNB = 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c;

    address public immutable strategyEngine;

    uint256 public totalDeposited;
    uint256 public totalAsBNB;
    uint256 public lastExchangeRate;
    uint256 public cumulativeYield;

    event Deposited(uint256 wbnbAmount, uint256 asBNBReceived, uint256 exchangeRate);
    event Withdrawn(uint256 asBNBRedeemed, uint256 wbnbReturned);
    event YieldHarvested(uint256 yieldAmount, uint256 newExchangeRate);

    error OnlyStrategyEngine();
    error MintFailed();

    modifier onlyStrategy() {
        if (msg.sender != strategyEngine) revert OnlyStrategyEngine();
        _;
    }

    constructor(address _strategyEngine) {
        strategyEngine = _strategyEngine;
    }

    function deposit(uint256 amount) external onlyStrategy nonReentrant {
        IWBNB(WBNB).withdraw(amount);
        uint256 asBNBBefore = IERC20(ASBNB_TOKEN).balanceOf(address(this));
        IAsterDEXMinting(ASBNB_MINTING).mint{value: amount}(amount);
        uint256 asBNBReceived = IERC20(ASBNB_TOKEN).balanceOf(address(this)) - asBNBBefore;
        if (asBNBReceived == 0) revert MintFailed();
        totalDeposited += amount;
        totalAsBNB += asBNBReceived;
        uint256 currentRate = _getExchangeRate();
        if (lastExchangeRate == 0) lastExchangeRate = currentRate;
        emit Deposited(amount, asBNBReceived, currentRate);
    }

    function withdraw(uint256 amount, address recipient) external onlyStrategy nonReentrant {
        uint256 currentRate = _getExchangeRate();
        uint256 asBNBToRedeem = currentRate > 0 ? (amount * 1e18) / currentRate : amount;
        if (asBNBToRedeem > totalAsBNB) asBNBToRedeem = totalAsBNB;
        uint256 bnbBefore = address(this).balance;
        IERC20(ASBNB_TOKEN).approve(ASBNB_MINTING, asBNBToRedeem);
        IAsterDEXMinting(ASBNB_MINTING).redeem(asBNBToRedeem);
        uint256 bnbReceived = address(this).balance - bnbBefore;
        IWBNB(WBNB).deposit{value: bnbReceived}();
        IERC20(WBNB).safeTransfer(recipient, bnbReceived);
        totalAsBNB -= asBNBToRedeem;
        totalDeposited = totalDeposited > bnbReceived ? totalDeposited - bnbReceived : 0;
        emit Withdrawn(asBNBToRedeem, bnbReceived);
    }

    function harvest() external onlyStrategy nonReentrant returns (uint256 yieldAmount) {
        uint256 currentRate = _getExchangeRate();
        if (currentRate > lastExchangeRate && lastExchangeRate > 0) {
            uint256 rateIncrease = currentRate - lastExchangeRate;
            yieldAmount = (totalAsBNB * rateIncrease) / 1e18;
            cumulativeYield += yieldAmount;
            emit YieldHarvested(yieldAmount, currentRate);
        }
        lastExchangeRate = currentRate;
    }

    function getHoldingsValue() external view returns (uint256) {
        return (totalAsBNB * _getExchangeRate()) / 1e18;
    }

    function _getExchangeRate() internal view returns (uint256) {
        try IAsterDEXMinting(ASBNB_MINTING).exchangeRate() returns (uint256 rate) {
            return rate;
        } catch {
            return 1e18;
        }
    }

    receive() external payable {}
}
