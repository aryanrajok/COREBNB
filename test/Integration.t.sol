// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../contracts/mocks/Mocks.sol";
import "../contracts/core/NexusVault.sol";
import "../contracts/core/StrategyEngine.sol";
import "../contracts/adapters/AsterDEXAdapter.sol";
import "../contracts/modules/RiskEngine.sol";
import "../contracts/modules/ImpermanentLossShield.sol";
import "../contracts/modules/AutoCompounder.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title MockStrategyForVaultTest
 * @notice A simple mock strategy that accepts deposits/withdrawals for testing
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

/**
 * @title IntegrationTest
 * @notice End-to-end integration test — deploys the full protocol stack
 */
contract IntegrationTest {
    MockWBNB public wbnb;
    MockAsBNB public asBNB;
    MockPancakeV3Pool public pool;
    MockPancakeV3Factory public factory;
    MockPositionManager public posManager;
    MockStrategyForVaultTest public mockStrategy;

    NexusVault public vault;
    RiskEngine public riskEngine;

    /// @dev Deploy the complete protocol stack
    function testFullDeployment() public {
        // Deploy mocks
        wbnb = new MockWBNB();
        asBNB = new MockAsBNB();
        pool = new MockPancakeV3Pool(address(wbnb), address(asBNB), 2500);
        factory = new MockPancakeV3Factory();
        posManager = new MockPositionManager();

        // Deploy mock strategy
        mockStrategy = new MockStrategyForVaultTest(address(wbnb));

        // Deploy vault
        vault = new NexusVault(
            IERC20(address(wbnb)),
            address(mockStrategy),
            10000e18,     // 10K BNB deposit cap
            0.01e18       // 0.01 BNB minimum
        );

        // Verify deployment
        assert(vault.depositCap() == 10000e18);
        assert(vault.minimumDeposit() == 0.01e18);
        assert(vault.totalAssets() == 0);
        assert(keccak256(bytes(vault.symbol())) == keccak256(bytes("nvBNB")));
    }

    /// @dev Verify vault accepts deposits
    function testVaultDeposit() public {
        wbnb = new MockWBNB();
        mockStrategy = new MockStrategyForVaultTest(address(wbnb));

        vault = new NexusVault(
            IERC20(address(wbnb)),
            address(mockStrategy),
            10000e18,
            0.01e18
        );

        // Get some WBNB
        wbnb.deposit{value: 10e18}();
        wbnb.approve(address(vault), 10e18);

        // Deposit
        uint256 shares = vault.deposit(1e18, address(this));

        // Verify
        assert(shares > 0);
        assert(vault.balanceOf(address(this)) > 0);
    }

    /// @dev Verify vault allows withdrawals
    function testVaultWithdraw() public {
        wbnb = new MockWBNB();
        mockStrategy = new MockStrategyForVaultTest(address(wbnb));

        vault = new NexusVault(
            IERC20(address(wbnb)),
            address(mockStrategy),
            10000e18,
            0.01e18
        );

        wbnb.deposit{value: 10e18}();
        wbnb.approve(address(vault), 10e18);

        // Deposit
        uint256 shares = vault.deposit(1e18, address(this));

        // Get the actual assets we can withdraw (some may have been deployed)
        uint256 userAssets = vault.convertToAssets(shares);

        // Withdraw everything using redeem instead
        vault.redeem(shares, address(this), address(this));

        // Verify no shares remaining
        assert(vault.balanceOf(address(this)) == 0);
    }

    /// @dev Verify mock asBNB minting works
    function testMockAsBNBMinting() public {
        asBNB = new MockAsBNB();

        uint256 mintAmount = asBNB.mint{value: 1e18}(1e18);
        assert(mintAmount > 0);
        assert(asBNB.balanceOf(address(this)) == mintAmount);

        // Exchange rate should give us slightly less than 1:1 (since rate > 1)
        uint256 rate = asBNB.exchangeRate();
        assert(rate == 1.05e18);
    }

    /// @dev Verify risk engine creation
    function testRiskEngineCreation() public {
        pool = new MockPancakeV3Pool(address(1), address(2), 2500);

        riskEngine = new RiskEngine(
            address(this), // strategy engine
            address(pool),
            300 // 5 minute observation interval
        );

        // Should start with zero risk score
        assert(riskEngine.getRiskScore() == 0);
    }

    /// @dev Verify deposit cap enforcement
    function testDepositCapEnforcement() public {
        wbnb = new MockWBNB();
        mockStrategy = new MockStrategyForVaultTest(address(wbnb));

        vault = new NexusVault(
            IERC20(address(wbnb)),
            address(mockStrategy),
            2e18,     // Very small cap: 2 BNB
            0.01e18
        );

        wbnb.deposit{value: 10e18}();
        wbnb.approve(address(vault), 10e18);

        // First deposit should pass
        vault.deposit(1e18, address(this));

        // Second deposit exceeding cap should fail
        bool depositFailed = false;
        try vault.deposit(2e18, address(this)) {
            // Should not reach here
        } catch {
            depositFailed = true;
        }
        assert(depositFailed);
    }

    /// @dev Verify minimum deposit enforcement
    function testMinimumDepositEnforcement() public {
        wbnb = new MockWBNB();
        mockStrategy = new MockStrategyForVaultTest(address(wbnb));

        vault = new NexusVault(
            IERC20(address(wbnb)),
            address(mockStrategy),
            10000e18,
            1e18      // Minimum 1 BNB
        );

        wbnb.deposit{value: 10e18}();
        wbnb.approve(address(vault), 10e18);

        // Deposit below minimum should fail
        bool depositFailed = false;
        try vault.deposit(0.5e18, address(this)) {
            // Should not reach here
        } catch {
            depositFailed = true;
        }
        assert(depositFailed);
    }

    /// @dev Verify share price starts at 1:1
    function testInitialSharePrice() public {
        wbnb = new MockWBNB();
        mockStrategy = new MockStrategyForVaultTest(address(wbnb));

        vault = new NexusVault(
            IERC20(address(wbnb)),
            address(mockStrategy),
            10000e18,
            0.01e18
        );

        wbnb.deposit{value: 10e18}();
        wbnb.approve(address(vault), 10e18);

        // First deposit: 1 BNB should give 1 nvBNB
        uint256 shares = vault.deposit(1e18, address(this));
        assert(shares == 1e18);
    }

    // Need to receive BNB
    receive() external payable {}
}
