/**
 * NexusYield — Web3 Integration Module
 * Connects the frontend to deployed smart contracts
 *
 * Operates in two modes:
 * - DEMO MODE: When no wallet/contracts are available (simulated data)
 * - LIVE MODE: When connected to BNB Chain with deployed contracts
 */

// CDN-loaded ethers will be on window.ethers
// <script src="https://cdn.ethers.io/lib/ethers-5.7.2.umd.min.js"></script>

class NexusWeb3 {
    constructor() {
        this.provider = null;
        this.signer = null;
        this.account = null;
        this.chainId = null;
        this.contracts = {};
        this.isLive = false;
        this.listeners = {};
    }

    // ═══════════════════════════════════════════════════
    //  WALLET CONNECTION
    // ═══════════════════════════════════════════════════

    async connect() {
        if (typeof window.ethereum === 'undefined') {
            throw new Error('No Web3 wallet detected. Install MetaMask.');
        }

        try {
            // Request accounts
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts',
            });

            this.account = accounts[0];

            // Use ethers.js if available, otherwise use raw ethereum API
            if (typeof ethers !== 'undefined') {
                this.provider = new ethers.providers.Web3Provider(window.ethereum);
                this.signer = this.provider.getSigner();

                // Get chain ID
                const network = await this.provider.getNetwork();
                this.chainId = network.chainId;
            } else {
                // Fallback: raw ethereum API
                const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
                this.chainId = parseInt(chainIdHex, 16);
                console.warn('⚠️ ethers.js not loaded — using basic wallet mode');
            }

            // Check if we're on BSC
            if (this.chainId !== 56 && this.chainId !== 97) {
                await this._switchToBSC();
            }

            // Initialize contracts (only if ethers is available)
            if (typeof ethers !== 'undefined') {
                this._initContracts();
            }

            // Listen for account/chain changes
            window.ethereum.on('accountsChanged', (accounts) => {
                this.account = accounts[0];
                this._emit('accountChanged', this.account);
            });

            window.ethereum.on('chainChanged', () => {
                window.location.reload();
            });

            this.isLive = true;
            this._emit('connected', this.account);
            return this.account;
        } catch (err) {
            console.error('Connection failed:', err);
            throw err;
        }
    }

    async disconnect() {
        this.provider = null;
        this.signer = null;
        this.account = null;
        this.contracts = {};
        this.isLive = false;
        this._emit('disconnected');
    }

    // ═══════════════════════════════════════════════════
    //  CONTRACT INITIALIZATION
    // ═══════════════════════════════════════════════════

    _initContracts() {
        if (!this.signer) return;

        // Only init if VAULT address is set (not zero)
        if (CONTRACTS.VAULT !== '0x0000000000000000000000000000000000000000') {
            this.contracts.vault = new ethers.Contract(CONTRACTS.VAULT, VAULT_ABI, this.signer);
            this.contracts.strategy = new ethers.Contract(CONTRACTS.STRATEGY_ENGINE, STRATEGY_ABI, this.signer);
            this.contracts.riskEngine = new ethers.Contract(CONTRACTS.RISK_ENGINE, RISK_ENGINE_ABI, this.signer);
            this.contracts.compounder = new ethers.Contract(CONTRACTS.AUTO_COMPOUNDER, COMPOUNDER_ABI, this.signer);
            this.contracts.wbnb = new ethers.Contract(CONTRACTS.WBNB, ERC20_ABI, this.signer);
        }
    }

    // ═══════════════════════════════════════════════════
    //  VAULT OPERATIONS
    // ═══════════════════════════════════════════════════

    async deposit(amountBNB) {
        if (!this.isLive || !this.contracts.vault) {
            throw new Error('Connect wallet and ensure contracts are deployed');
        }

        const amount = ethers.utils.parseEther(amountBNB.toString());

        // Approve WBNB
        const allowance = await this.contracts.wbnb.allowance(this.account, CONTRACTS.VAULT);
        if (allowance.lt(amount)) {
            const approveTx = await this.contracts.wbnb.approve(CONTRACTS.VAULT, ethers.constants.MaxUint256);
            await approveTx.wait();
        }

        // Deposit
        const tx = await this.contracts.vault.deposit(amount, this.account);
        const receipt = await tx.wait();

        this._emit('deposit', { amount: amountBNB, tx: receipt.transactionHash });
        return receipt;
    }

    async withdraw(amountBNB) {
        if (!this.isLive || !this.contracts.vault) {
            throw new Error('Connect wallet and ensure contracts are deployed');
        }

        const amount = ethers.utils.parseEther(amountBNB.toString());
        const tx = await this.contracts.vault.withdraw(amount, this.account, this.account);
        const receipt = await tx.wait();

        this._emit('withdraw', { amount: amountBNB, tx: receipt.transactionHash });
        return receipt;
    }

    // ═══════════════════════════════════════════════════
    //  READ PROTOCOL DATA
    // ═══════════════════════════════════════════════════

    async getVaultMetrics() {
        if (!this.contracts.vault) return null;

        try {
            const [totalAssets, totalDeployed, idleCapital, totalYield, sharePrice, lastHarvest] =
                await this.contracts.vault.getMetrics();

            return {
                totalAssets: ethers.utils.formatEther(totalAssets),
                totalDeployed: ethers.utils.formatEther(totalDeployed),
                idleCapital: ethers.utils.formatEther(idleCapital),
                totalYield: ethers.utils.formatEther(totalYield),
                sharePrice: ethers.utils.formatEther(sharePrice),
                lastHarvest: lastHarvest.toNumber(),
            };
        } catch (err) {
            console.error('Failed to read vault metrics:', err);
            return null;
        }
    }

    async getStrategyMetrics() {
        if (!this.contracts.strategy) return null;

        try {
            const [
                asterDeployed, pancakeDeployed,
                asterAllocation, pancakeAllocation,
                rebalanceCount, safeHarbor,
                asterYield, pancakeYield
            ] = await this.contracts.strategy.getStrategyMetrics();

            return {
                asterDeployed: ethers.utils.formatEther(asterDeployed),
                pancakeDeployed: ethers.utils.formatEther(pancakeDeployed),
                asterAllocation: asterAllocation.toNumber() / 100,
                pancakeAllocation: pancakeAllocation.toNumber() / 100,
                rebalanceCount: rebalanceCount.toNumber(),
                safeHarbor: safeHarbor,
                asterYield: ethers.utils.formatEther(asterYield),
                pancakeYield: ethers.utils.formatEther(pancakeYield),
            };
        } catch (err) {
            console.error('Failed to read strategy metrics:', err);
            return null;
        }
    }

    async getRiskMetrics() {
        if (!this.contracts.riskEngine) return null;

        try {
            const [riskScore, volatility, observationCount, lastUpdate, currentPrice] =
                await this.contracts.riskEngine.getRiskMetrics();

            return {
                riskScore: riskScore.toNumber(),
                volatility: ethers.utils.formatEther(volatility),
                observationCount: observationCount.toNumber(),
                lastUpdate: lastUpdate.toNumber(),
                currentPrice: ethers.utils.formatEther(currentPrice),
            };
        } catch (err) {
            console.error('Failed to read risk metrics:', err);
            return null;
        }
    }

    async getUserPosition() {
        if (!this.contracts.vault || !this.account) return null;

        try {
            const shares = await this.contracts.vault.balanceOf(this.account);
            const assets = await this.contracts.vault.convertToAssets(shares);

            return {
                shares: ethers.utils.formatEther(shares),
                assets: ethers.utils.formatEther(assets),
            };
        } catch (err) {
            console.error('Failed to read user position:', err);
            return null;
        }
    }

    // ═══════════════════════════════════════════════════
    //  AUTOMATION ACTIONS  (Permissionless)
    // ═══════════════════════════════════════════════════

    async triggerCompound() {
        if (!this.contracts.compounder) {
            throw new Error('Contracts not deployed');
        }

        const tx = await this.contracts.compounder.compound();
        const receipt = await tx.wait();
        this._emit('compound', { tx: receipt.transactionHash });
        return receipt;
    }

    async triggerRebalance() {
        if (!this.contracts.strategy) {
            throw new Error('Contracts not deployed');
        }

        const tx = await this.contracts.strategy.rebalance();
        const receipt = await tx.wait();
        this._emit('rebalance', { tx: receipt.transactionHash });
        return receipt;
    }

    async triggerObservation() {
        if (!this.contracts.riskEngine) {
            throw new Error('Contracts not deployed');
        }

        const tx = await this.contracts.riskEngine.observe();
        const receipt = await tx.wait();
        this._emit('observe', { tx: receipt.transactionHash });
        return receipt;
    }

    // ═══════════════════════════════════════════════════
    //  HELPERS
    // ═══════════════════════════════════════════════════

    async _switchToBSC() {
        try {
            await window.ethereum.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: '0x38' }], // BSC Mainnet
            });
        } catch (switchError) {
            // Chain not added, add it
            if (switchError.code === 4902) {
                await window.ethereum.request({
                    method: 'wallet_addEthereumChain',
                    params: [{
                        chainId: '0x38',
                        chainName: 'BNB Smart Chain',
                        nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
                        rpcUrls: ['https://bsc-dataseed1.binance.org'],
                        blockExplorerUrls: ['https://bscscan.com'],
                    }],
                });
            }
        }
    }

    getShortAddress() {
        if (!this.account) return null;
        return this.account.slice(0, 6) + '...' + this.account.slice(-4);
    }

    // Simple event emitter
    on(event, callback) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(callback);
    }

    _emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach((cb) => cb(data));
        }
    }
}

// Create global instance
window.nexusWeb3 = new NexusWeb3();
