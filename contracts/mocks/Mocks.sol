// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title MockWBNB
 * @notice Mock Wrapped BNB for testing
 */
contract MockWBNB is ERC20 {
    constructor() ERC20("Wrapped BNB", "WBNB") {}

    function deposit() external payable {
        _mint(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external {
        _burn(msg.sender, amount);
        (bool ok,) = msg.sender.call{value: amount}("");
        require(ok, "Transfer failed");
    }

    receive() external payable {
        _mint(msg.sender, msg.value);
    }
}

/**
 * @title MockAsterDEXMinting
 * @notice Mock asBNB minting for testing
 */
contract MockAsBNB is ERC20 {
    uint256 public rate = 1.05e18; // 1 asBNB = 1.05 BNB (5% yield accrued)

    constructor() ERC20("Mock asBNB", "asBNB") {}

    function mint(uint256) external payable returns (uint256) {
        uint256 asBNBAmount = (msg.value * 1e18) / rate;
        _mint(msg.sender, asBNBAmount);
        return asBNBAmount;
    }

    function redeem(uint256 amount) external returns (uint256) {
        _burn(msg.sender, amount);
        uint256 bnbAmount = (amount * rate) / 1e18;
        (bool ok,) = msg.sender.call{value: bnbAmount}("");
        require(ok, "Transfer failed");
        return bnbAmount;
    }

    function exchangeRate() external view returns (uint256) {
        return rate;
    }

    function setRate(uint256 _rate) external {
        rate = _rate;
    }

    function totalValueLocked() external view returns (uint256) {
        return address(this).balance;
    }

    function currentAPY() external pure returns (uint256) {
        return 28e16; // 28%
    }

    receive() external payable {}
}

/**
 * @title MockPancakeV3Pool
 * @notice Mock PancakeSwap V3 pool for testing
 */
contract MockPancakeV3Pool {
    address public token0;
    address public token1;
    uint24 public fee;

    uint160 public sqrtPriceX96 = 79228162514264337593543950336; // price = 1.0
    int24 public currentTick = 0;

    constructor(address _token0, address _token1, uint24 _fee) {
        token0 = _token0;
        token1 = _token1;
        fee = _fee;
    }

    function slot0() external view returns (
        uint160, int24, uint16, uint16, uint16, uint8, bool
    ) {
        return (sqrtPriceX96, currentTick, 0, 1, 1, 0, true);
    }

    function tickSpacing() external pure returns (int24) {
        return 10;
    }

    function liquidity() external pure returns (uint128) {
        return 1000000e18;
    }

    function setPrice(uint160 _sqrtPriceX96, int24 _tick) external {
        sqrtPriceX96 = _sqrtPriceX96;
        currentTick = _tick;
    }

    function observe(uint32[] calldata) external pure returns (
        int56[] memory tickCumulatives,
        uint160[] memory secondsPerLiquidityCumulativeX128s
    ) {
        tickCumulatives = new int56[](2);
        secondsPerLiquidityCumulativeX128s = new uint160[](2);
    }
}

/**
 * @title MockPancakeV3Factory
 */
contract MockPancakeV3Factory {
    mapping(bytes32 => address) public pools;

    function setPool(address tokenA, address tokenB, uint24 _fee, address pool) external {
        pools[keccak256(abi.encodePacked(tokenA, tokenB, _fee))] = pool;
    }

    function getPool(address tokenA, address tokenB, uint24 _fee) external view returns (address) {
        address p = pools[keccak256(abi.encodePacked(tokenA, tokenB, _fee))];
        if (p != address(0)) return p;
        return pools[keccak256(abi.encodePacked(tokenB, tokenA, _fee))];
    }

    function createPool(address, address, uint24) external pure returns (address) {
        return address(0);
    }

    function owner() external pure returns (address) {
        return address(0);
    }

    function feeAmountTickSpacing(uint24) external pure returns (int24) {
        return 10;
    }
}

/**
 * @title MockPositionManager
 */
contract MockPositionManager {
    uint256 public nextTokenId = 1;
    mapping(uint256 => bool) public exists;

    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }

    function mint(MintParams calldata) external payable returns (
        uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1
    ) {
        tokenId = nextTokenId++;
        liquidity = 1000e18;
        amount0 = 0;
        amount1 = 0;
        exists[tokenId] = true;
    }

    struct DecreaseLiquidityParams {
        uint256 tokenId;
        uint128 liquidity;
        uint256 amount0Min;
        uint256 amount1Min;
        uint256 deadline;
    }

    function decreaseLiquidity(DecreaseLiquidityParams calldata) external returns (uint256, uint256) {
        return (0, 0);
    }

    struct CollectParams {
        uint256 tokenId;
        address recipient;
        uint128 amount0Max;
        uint128 amount1Max;
    }

    function collect(CollectParams calldata) external payable returns (uint256, uint256) {
        return (0.01e18, 0.01e18);
    }

    function burn(uint256 tokenId) external payable {
        delete exists[tokenId];
    }

    function positions(uint256) external pure returns (
        uint96, address, address, address, uint24, int24, int24,
        uint128, uint256, uint256, uint128, uint128
    ) {
        return (0, address(0), address(0), address(0), 0, 0, 0, 1000e18, 0, 0, 0, 0);
    }

    function totalSupply() external view returns (uint256) {
        return nextTokenId - 1;
    }
}

/**
 * @title MockStrategyForVaultTest
 * @notice Minimal strategy mock that accepts deposits and returns WBNB on withdraw
 *         Used in testnet deployment to make the vault work without full strategy infra
 */
contract MockStrategyForVaultTest {
    IERC20 public wbnb;

    constructor(address _wbnb) {
        wbnb = IERC20(_wbnb);
    }

    function onDeposit(uint256) external {}

    function onWithdraw(uint256 amount) external {
        // Return the requested WBNB to the vault (msg.sender)
        wbnb.transfer(msg.sender, amount);
    }

    function harvest() external pure returns (uint256) {
        return 0;
    }

    receive() external payable {}
}
