/**
 * NexusYield — The Self-Driving Yield Engine
 * Frontend Dashboard — Autonomous Protocol Visualization
 */

// ═══════════════════════════════════════════════════════════
//                    NETWORK SAFETY GUARD
//  Prevents deposits/withdrawals on wrong chain (e.g. mainnet)
// ═══════════════════════════════════════════════════════════

const ALLOWED_CHAIN_ID = 97; // BSC Testnet
const ALLOWED_CHAIN_NAME = 'BSC Testnet';

/**
 * Checks that the user is on the correct network before any transaction.
 * Returns true if safe to proceed, false if wrong network.
 */
async function requireCorrectNetwork() {
    try {
        if (!window.ethereum) return false;

        const chainIdHex = window.ethereum.chainId || await window.ethereum.request({ method: 'eth_chainId' });
        const chainId = parseInt(chainIdHex, 16);

        if (chainId === ALLOWED_CHAIN_ID) {
            return true; // ✅ Correct network
        }

        // ❌ Wrong network!
        const chainNames = { 1: 'Ethereum Mainnet', 56: 'BNB Chain Mainnet', 97: 'BSC Testnet', 137: 'Polygon' };
        const currentName = chainNames[chainId] || `Chain ${chainId}`;

        showToast(
            `⚠️ WRONG NETWORK! You are on ${currentName}. This app only works on ${ALLOWED_CHAIN_NAME}. Switch your network to avoid losing funds!`,
            'error'
        );

        // Try to auto-switch the network
        try {
            await window.ethereum.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: '0x' + ALLOWED_CHAIN_ID.toString(16) }],
            });
            showToast(`✓ Switched to ${ALLOWED_CHAIN_NAME}`, 'success');
            return true;
        } catch (switchErr) {
            // If testnet not added, try to add it
            if (switchErr.code === 4902) {
                try {
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [{
                            chainId: '0x61',
                            chainName: 'BNB Smart Chain Testnet',
                            nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
                            rpcUrls: ['https://data-seed-prebsc-1-s1.binance.org:8545/'],
                            blockExplorerUrls: ['https://testnet.bscscan.com/'],
                        }],
                    });
                    showToast(`✓ Added & switched to ${ALLOWED_CHAIN_NAME}`, 'success');
                    return true;
                } catch (addErr) {
                    showToast('Please manually switch to BSC Testnet in MetaMask', 'error');
                }
            } else {
                showToast('Please manually switch to BSC Testnet in MetaMask', 'error');
            }
        }

        return false; // Don't proceed

    } catch (err) {
        console.error('Network check failed:', err);
        return false;
    }
}

// ═══════════════════════════════════════════════════════════
//                    SIMULATED ENGINE DATA
// ═══════════════════════════════════════════════════════════

const ENGINE_STATE = {
    tvl: 2847392,
    apy: 24.7,
    rebalances: 156,
    compounds: 847,
    riskScore: 23,
    asterAllocation: 70,
    pancakeAllocation: 30,
    asterDeployed: 1993174,
    pancakeDeployed: 854218,
    totalYield: 147382,
    asterAPY: 28.3,
    pancakeAPY: 16.8,
    compoundBoost: 4.2,
    totalBounties: 42.3,
    sharePrice: 1.047,
    volatility: 1.2,
    twapDeviation: 0.8,
    currentIL: 0.3,
    ilThreshold: 2.0,
    safeHarborThreshold: 5.0,
    safeHarborActive: false,
};

// ═══════════════════════════════════════════════════════════
//                    ACTIVITY LOG
// ═══════════════════════════════════════════════════════════

const ACTIVITY_TEMPLATES = [
    {
        type: 'compound',
        icon: '🔄',
        title: 'Auto-Compound Executed',
        detail: () => `Harvested ${(Math.random() * 2 + 0.5).toFixed(3)} BNB → Re-deployed to strategy`,
    },
    {
        type: 'observe',
        icon: '👁️',
        title: 'Risk Observation Recorded',
        detail: () => `Volatility: ${(Math.random() * 2 + 0.5).toFixed(1)}% | Risk Score: ${Math.floor(Math.random() * 35 + 10)}`,
    },
    {
        type: 'rebalance',
        icon: '⚖️',
        title: 'Portfolio Rebalanced',
        detail: () => {
            const aster = Math.floor(Math.random() * 20 + 60);
            return `AsterDEX: ${aster}% → PancakeSwap: ${100 - aster}% | Drift exceeded 5%`;
        },
    },
    {
        type: 'compound',
        icon: '💰',
        title: 'Bounty Claimed',
        detail: () => `Caller earned ${(Math.random() * 0.05 + 0.01).toFixed(4)} BNB bounty for compounding`,
    },
    {
        type: 'observe',
        icon: '📊',
        title: 'TWAP Price Recorded',
        detail: () => `BNB/USDT: $${(Math.random() * 50 + 600).toFixed(2)} | Deviation: ${(Math.random() * 1.5).toFixed(2)}%`,
    },
    {
        type: 'shield',
        icon: '🛡️',
        title: 'IL Shield Check Passed',
        detail: () => `Current IL: ${(Math.random() * 0.5).toFixed(2)}% | Threshold: 2.0% — Position safe`,
    },
];

function generateTimeAgo() {
    const minutes = Math.floor(Math.random() * 120 + 1);
    if (minutes < 60) return `${minutes}m ago`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m ago`;
}

function populateActivityLog() {
    const container = document.getElementById('logEntries');
    if (!container) return;

    container.innerHTML = '';

    const entries = [];
    for (let i = 0; i < 8; i++) {
        const template = ACTIVITY_TEMPLATES[Math.floor(Math.random() * ACTIVITY_TEMPLATES.length)];
        entries.push({
            ...template,
            detailText: template.detail(),
            time: generateTimeAgo(),
        });
    }

    entries.sort((a, b) => {
        const parse = (t) => {
            const m = t.match(/(\d+)/);
            return m ? parseInt(m[1]) : 0;
        };
        return parse(a.time) - parse(b.time);
    });

    entries.forEach((entry, index) => {
        const el = document.createElement('div');
        el.className = `log-entry ${entry.type}`;
        el.style.animationDelay = `${index * 0.08}s`;
        el.innerHTML = `
            <span class="log-entry-icon">${entry.icon}</span>
            <div class="log-entry-content">
                <span class="log-entry-title">${entry.title}</span>
                <span class="log-entry-detail">${entry.detailText}</span>
            </div>
            <span class="log-entry-time">${entry.time}</span>
        `;
        container.appendChild(el);
    });
}

// ═══════════════════════════════════════════════════════════
//                    LIVE COUNTER ANIMATION
// ═══════════════════════════════════════════════════════════

function animateValue(element, start, end, duration, prefix = '', suffix = '', decimals = 0) {
    if (!element) return;

    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        const current = start + (end - start) * eased;

        if (decimals > 0) {
            element.textContent = prefix + current.toFixed(decimals) + suffix;
        } else {
            element.textContent = prefix + Math.floor(current).toLocaleString() + suffix;
        }

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

function initCounterAnimations() {
    const tvl = document.getElementById('tvlValue');
    const apy = document.getElementById('apyValue');
    const rebalance = document.getElementById('rebalanceValue');

    animateValue(tvl, 0, ENGINE_STATE.tvl, 2000, '$', '', 0);
    animateValue(apy, 0, ENGINE_STATE.apy, 2000, '', '%', 1);
    animateValue(rebalance, 0, ENGINE_STATE.rebalances, 2000);
}

// ═══════════════════════════════════════════════════════════
//                    LIVE DATA SIMULATION
// ═══════════════════════════════════════════════════════════

function simulateLiveUpdates() {
    setInterval(() => {
        // Slightly fluctuate TVL
        ENGINE_STATE.tvl += (Math.random() - 0.4) * 1000;
        const totalAssets = document.getElementById('totalAssets');
        if (totalAssets) {
            totalAssets.textContent = '$' + Math.floor(ENGINE_STATE.tvl).toLocaleString();
        }

        // Fluctuate risk score
        ENGINE_STATE.riskScore = Math.max(5, Math.min(50,
            ENGINE_STATE.riskScore + (Math.random() - 0.5) * 4
        ));
        updateRiskGauge(Math.floor(ENGINE_STATE.riskScore));

        // Update compound count
        if (Math.random() > 0.7) {
            ENGINE_STATE.compounds++;
            const cc = document.getElementById('compoundCount');
            if (cc) cc.textContent = ENGINE_STATE.compounds;
        }
    }, 5000);

    // Add new log entry periodically
    setInterval(() => {
        addNewLogEntry();
    }, 12000);
}

function addNewLogEntry() {
    const container = document.getElementById('logEntries');
    if (!container) return;

    const template = ACTIVITY_TEMPLATES[Math.floor(Math.random() * ACTIVITY_TEMPLATES.length)];

    const el = document.createElement('div');
    el.className = `log-entry ${template.type}`;
    el.innerHTML = `
        <span class="log-entry-icon">${template.icon}</span>
        <div class="log-entry-content">
            <span class="log-entry-title">${template.title}</span>
            <span class="log-entry-detail">${template.detail()}</span>
        </div>
        <span class="log-entry-time">Just now</span>
    `;

    container.prepend(el);

    // Remove last entry if too many
    if (container.children.length > 10) {
        container.lastChild.remove();
    }
}

// ═══════════════════════════════════════════════════════════
//                    RISK GAUGE
// ═══════════════════════════════════════════════════════════

function updateRiskGauge(score) {
    const gaugeArc = document.getElementById('gaugeArc');
    const gaugeNumber = document.getElementById('gaugeNumber');
    const gaugeStatus = document.getElementById('gaugeStatus');
    const riskScoreMetric = document.getElementById('riskScore');

    if (!gaugeArc || !gaugeNumber) return;

    const maxOffset = 251;
    const offset = maxOffset - (score / 100) * maxOffset;
    gaugeArc.setAttribute('stroke-dashoffset', offset);

    gaugeNumber.textContent = score;
    if (riskScoreMetric) riskScoreMetric.textContent = score;

    if (gaugeStatus) {
        if (score < 30) {
            gaugeStatus.textContent = 'LOW RISK';
            gaugeStatus.className = 'gauge-status low';
        } else if (score < 60) {
            gaugeStatus.textContent = 'MODERATE RISK';
            gaugeStatus.className = 'gauge-status moderate';
        } else {
            gaugeStatus.textContent = 'HIGH RISK';
            gaugeStatus.className = 'gauge-status high';
        }
    }
}

// ═══════════════════════════════════════════════════════════
//                    NAVIGATION
// ═══════════════════════════════════════════════════════════

function initNavigation() {
    const nav = document.getElementById('navbar');
    const links = document.querySelectorAll('.nav-link');

    // Scroll effect
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    });

    // Active link tracking
    const sections = document.querySelectorAll('.section');
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    links.forEach((link) => link.classList.remove('active'));
                    const target = document.querySelector(`.nav-link[href="#${entry.target.id}"]`);
                    if (target) target.classList.add('active');
                }
            });
        },
        { threshold: 0.3 }
    );

    sections.forEach((section) => observer.observe(section));

    // Smooth scroll
    links.forEach((link) => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const href = link.getAttribute('href');
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

// ═══════════════════════════════════════════════════════════
//                    MODAL
// ═══════════════════════════════════════════════════════════

function initModal() {
    const modal = document.getElementById('depositModal');
    const depositBtn = document.getElementById('depositBtn');
    const closeBtn = document.getElementById('modalClose');
    const depositInput = document.getElementById('depositAmount');
    const sharesPreview = document.getElementById('sharesPreview');

    if (depositBtn) {
        depositBtn.addEventListener('click', () => {
            modal.classList.add('active');
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            modal.classList.remove('active');
        });
    }

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    }

    if (depositInput && sharesPreview) {
        depositInput.addEventListener('input', () => {
            const value = parseFloat(depositInput.value) || 0;
            const shares = (value / ENGINE_STATE.sharePrice).toFixed(4);
            sharesPreview.textContent = `${shares} nvBNB`;
        });
    }

    const confirmBtn = document.getElementById('confirmDeposit');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {

            // ── If wallet not connected: open wallet modal ──
            if (!walletConnected || !connectedAccount) {
                const depositModal = document.getElementById('depositModal');
                if (depositModal) depositModal.classList.remove('active');
                const walletModal = document.getElementById('walletModal');
                if (walletModal) walletModal.classList.add('active');
                showToast('Connect your wallet first to deposit', 'info');
                return;
            }

            // ── NETWORK SAFETY CHECK ──
            if (!await requireCorrectNetwork()) return;

            // ── Validate amount ──
            const depositInput = document.getElementById('depositAmount');
            const amount = parseFloat(depositInput?.value) || 0;
            if (amount < 0.001) {
                showToast('Enter a valid amount (minimum 0.001 BNB)', 'error');
                return;
            }

            // ── No contracts deployed yet (demo mode) ──
            if (!window.VAULT_ADDRESS) {
                showToast('Deploy contracts first: run  npm run deploy:testnet  in terminal', 'info');
                confirmBtn.textContent = 'Contracts Not Deployed Yet';
                confirmBtn.style.opacity = '0.6';
                setTimeout(() => {
                    confirmBtn.textContent = 'Deposit & Start Earning';
                    confirmBtn.style.opacity = '1';
                }, 3000);
                return;
            }

            // ── Real on-chain deposit ──
            try {
                const provider = new ethers.providers.Web3Provider(window.ethereum);
                const signer = provider.getSigner();
                const amountWei = ethers.utils.parseEther(amount.toString());

                const wbnb = new ethers.Contract(window.WBNB_ADDRESS, [
                    'function deposit() payable',
                    'function approve(address,uint256) returns (bool)',
                ], signer);

                confirmBtn.textContent = 'Wrapping BNB...';
                confirmBtn.style.opacity = '0.7';
                showToast('Step 1/3: Wrapping BNB → WBNB...', 'info');
                await (await wbnb.deposit({ value: amountWei })).wait();

                showToast('Step 2/3: Approving vault...', 'info');
                await (await wbnb.approve(window.VAULT_ADDRESS, amountWei)).wait();

                const vault = new ethers.Contract(window.VAULT_ADDRESS, [
                    'function deposit(uint256,address) returns (uint256)',
                    'function balanceOf(address) view returns (uint256)',
                ], signer);

                confirmBtn.textContent = 'Depositing...';
                showToast('Step 3/3: Depositing into NexusVault...', 'info');
                const depositTx = await vault.deposit(amountWei, connectedAccount);
                const depositReceipt = await depositTx.wait();

                const shares = await vault.balanceOf(connectedAccount);
                const shareFmt = parseFloat(ethers.utils.formatEther(shares)).toFixed(4);
                showToast('✓ Deposited! You received ' + shareFmt + ' nvBNB', 'success');

                const depositModal2 = document.getElementById('depositModal');
                if (depositModal2) depositModal2.classList.remove('active');

                // ── Save transaction to history ──
                const txData = {
                    type: 'deposit',
                    amount: amount.toFixed(4),
                    shares: shareFmt,
                    hash: depositReceipt.transactionHash,
                    blockNumber: depositReceipt.blockNumber,
                    gasUsed: depositReceipt.gasUsed?.toString(),
                    timestamp: Date.now(),
                    account: connectedAccount,
                };
                saveTransaction(txData);

                // ── Show transaction receipt modal ──
                showTransactionReceipt(txData);

                // ── Update user position ──
                updateUserPosition();

            } catch (err) {
                console.error('Deposit failed:', err);
                showToast(err.code === 4001 ? 'Deposit cancelled' : 'Deposit failed: ' + (err.reason || err.message), 'error');
            } finally {
                confirmBtn.textContent = 'Deposit & Start Earning';
                confirmBtn.style.opacity = '1';
            }
        });
    }
}

// ═══════════════════════════════════════════════════════════
//                    CONNECT WALLET (Modal + Dropdown)
// ═══════════════════════════════════════════════════════════

let walletConnected = false;
let connectedAccount = null;

function initWalletConnect() {
    const connectBtn = document.getElementById('connectBtn');
    const walletModal = document.getElementById('walletModal');
    const walletModalClose = document.getElementById('walletModalClose');
    const walletDropdown = document.getElementById('walletDropdown');
    const disconnectBtn = document.getElementById('disconnectBtn');
    const copyAddrBtn = document.getElementById('copyAddrBtn');
    const viewExplorerBtn = document.getElementById('viewExplorerBtn');

    if (!connectBtn) return;

    // Detect installed wallets on load
    detectInstalledWallets();

    // Click Connect Wallet button
    connectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (walletConnected) {
            // Toggle dropdown
            walletDropdown.classList.toggle('active');
        } else {
            // Open wallet selection modal
            walletModal.classList.add('active');
        }
    });

    // Close modal
    if (walletModalClose) {
        walletModalClose.addEventListener('click', () => {
            walletModal.classList.remove('active');
        });
    }

    if (walletModal) {
        walletModal.addEventListener('click', (e) => {
            if (e.target === walletModal) {
                walletModal.classList.remove('active');
            }
        });
    }

    // Wallet option clicks
    document.querySelectorAll('.wallet-option').forEach(option => {
        option.addEventListener('click', async () => {
            const walletType = option.getAttribute('data-wallet');
            await connectWithWallet(walletType);
        });
    });

    // Disconnect button
    if (disconnectBtn) {
        disconnectBtn.addEventListener('click', () => {
            disconnectWallet();
        });
    }

    // Copy address
    if (copyAddrBtn) {
        copyAddrBtn.addEventListener('click', () => {
            if (connectedAccount) {
                navigator.clipboard.writeText(connectedAccount).then(() => {
                    const originalText = copyAddrBtn.innerHTML;
                    copyAddrBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!';
                    copyAddrBtn.style.color = '#00D395';
                    setTimeout(() => {
                        copyAddrBtn.innerHTML = originalText;
                        copyAddrBtn.style.color = '';
                    }, 2000);
                });
            }
        });
    }

    // View on BscScan
    if (viewExplorerBtn) {
        viewExplorerBtn.addEventListener('click', () => {
            if (connectedAccount) {
                window.open(`https://bscscan.com/address/${connectedAccount}`, '_blank');
            }
        });
    }

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        const wrapper = document.getElementById('walletWrapper');
        if (wrapper && !wrapper.contains(e.target)) {
            walletDropdown.classList.remove('active');
        }
    });
}

function detectInstalledWallets() {
    const hasAnyWallet = typeof window.ethereum !== 'undefined';
    // Check wallet flags (use truthy, not strict ===, as some wallets use getters)
    const hasMetaMask = hasAnyWallet && window.ethereum.isMetaMask;
    const hasTrust = hasAnyWallet && (window.ethereum.isTrust || window.ethereum.isTrustWallet);
    const hasCoinbase = hasAnyWallet && (window.ethereum.isCoinbaseWallet || window.ethereum.isCoinbaseBrowser);

    // MetaMask
    const tagMM = document.getElementById('tag-metamask');
    if (tagMM) {
        if (hasMetaMask || hasAnyWallet) {
            tagMM.textContent = '✓ Installed';
            tagMM.classList.add('detected');
        } else {
            tagMM.textContent = 'Not Installed';
            tagMM.classList.remove('detected');
        }
    }

    // Trust Wallet
    const optTrust = document.getElementById('opt-trust');
    if (optTrust) {
        const tag = optTrust.querySelector('.wallet-option-tag');
        if (tag) {
            if (hasTrust) {
                tag.textContent = '✓ Installed';
                tag.classList.add('detected');
            } else {
                tag.textContent = 'Not Installed';
                tag.classList.remove('detected');
            }
        }
    }

    // Coinbase
    const optCB = document.getElementById('opt-coinbase');
    if (optCB) {
        const tag = optCB.querySelector('.wallet-option-tag');
        if (tag) {
            if (hasCoinbase) {
                tag.textContent = '✓ Installed';
                tag.classList.add('detected');
            } else {
                tag.textContent = 'Not Installed';
                tag.classList.remove('detected');
            }
        }
    }

    // WalletConnect — requires separate SDK, show as available
    const optWC = document.getElementById('opt-walletconnect');
    if (optWC) {
        const tag = optWC.querySelector('.wallet-option-tag');
        if (tag) {
            tag.textContent = 'Coming Soon';
        }
    }
}

// Show a toast notification
function showToast(message, type = 'info') {
    const existing = document.getElementById('walletToast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'walletToast';
    toast.style.cssText = `
        position: fixed;
        bottom: 30px;
        right: 30px;
        padding: 16px 24px;
        border-radius: 12px;
        font-family: 'Inter', sans-serif;
        font-size: 0.9rem;
        font-weight: 500;
        z-index: 9999;
        animation: toastSlideIn 0.3s ease-out;
        box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 400px;
    `;

    if (type === 'success') {
        toast.style.background = 'rgba(0, 211, 149, 0.15)';
        toast.style.border = '1px solid rgba(0, 211, 149, 0.3)';
        toast.style.color = '#00D395';
    } else if (type === 'error') {
        toast.style.background = 'rgba(255, 68, 68, 0.15)';
        toast.style.border = '1px solid rgba(255, 68, 68, 0.3)';
        toast.style.color = '#ff6b6b';
    } else {
        toast.style.background = 'rgba(240, 185, 11, 0.15)';
        toast.style.border = '1px solid rgba(240, 185, 11, 0.3)';
        toast.style.color = '#F0B90B';
    }

    toast.textContent = message;
    document.body.appendChild(toast);

    if (!document.getElementById('toastStyles')) {
        const s = document.createElement('style');
        s.id = 'toastStyles';
        s.textContent = `
            @keyframes toastSlideIn {
                from { opacity:0; transform: translateY(20px); }
                to { opacity:1; transform: translateY(0); }
            }
        `;
        document.head.appendChild(s);
    }

    setTimeout(() => {
        toast.style.transition = 'all 0.3s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Download URLs for each wallet
const WALLET_DOWNLOAD_URLS = {
    metamask: 'https://metamask.io/download/',
    trust: 'https://trustwallet.com/browser-extension',
    coinbase: 'https://www.coinbase.com/wallet/downloads',
    walletconnect: null, // requires SDK, not a browser extension
};

// Names for display
const WALLET_NAMES = {
    metamask: 'MetaMask',
    trust: 'Trust Wallet',
    coinbase: 'Coinbase Wallet',
    walletconnect: 'WalletConnect',
};

// Check if a specific wallet is actually installed
function isWalletInstalled(walletType) {
    if (typeof window.ethereum === 'undefined') return false;

    switch (walletType) {
        case 'metamask':
            // MetaMask IS the window.ethereum provider
            return true;
        case 'trust':
            return !!(window.ethereum.isTrust || window.ethereum.isTrustWallet);
        case 'coinbase':
            return !!(window.ethereum.isCoinbaseWallet || window.ethereum.isCoinbaseBrowser);
        case 'walletconnect':
            return false; // WalletConnect requires SDK integration
        default:
            return false;
    }
}

async function connectWithWallet(walletType) {
    const walletModal = document.getElementById('walletModal');
    const connectBtn = document.getElementById('connectBtn');
    const walletName = WALLET_NAMES[walletType] || walletType;

    // ─── WalletConnect — not supported yet ───
    if (walletType === 'walletconnect') {
        showToast('WalletConnect requires SDK integration — coming soon!', 'info');
        return;
    }

    // ─── Check if THIS specific wallet is installed ───
    if (!isWalletInstalled(walletType)) {
        const downloadUrl = WALLET_DOWNLOAD_URLS[walletType];
        showToast(`${walletName} is not installed. Opening download page...`, 'error');
        walletModal.classList.remove('active');

        if (downloadUrl) {
            setTimeout(() => {
                window.open(downloadUrl, '_blank');
            }, 800);
        }
        return;
    }

    try {
        // ─── Step 1: Show connecting state ───
        connectBtn.innerHTML = '<span class="btn-pulse"></span> Connecting...';
        showToast(`Opening ${walletName} — please approve in the popup...`, 'info');

        // ─── Step 2: Revoke old permissions so MetaMask forgets this site ───
        // This forces MetaMask to show its approval popup every time
        try {
            await window.ethereum.request({
                method: 'wallet_revokePermissions',
                params: [{ eth_accounts: {} }],
            });
        } catch (e) {
            // wallet_revokePermissions not supported in older versions — that's OK
        }

        // ─── Step 3: Request fresh permission — THIS opens the MetaMask popup ───
        // wallet_requestPermissions ALWAYS shows the popup where
        // user must click "Connect" and choose accounts manually
        await window.ethereum.request({
            method: 'wallet_requestPermissions',
            params: [{ eth_accounts: {} }],
        });

        // ─── Step 4: Now get the approved accounts ───
        const accounts = await window.ethereum.request({
            method: 'eth_requestAccounts',
        });

        // Validate we got a real account
        if (!accounts || accounts.length === 0) {
            showToast('No account returned — did you cancel?', 'error');
            connectBtn.innerHTML = '<span class="btn-pulse"></span> Connect Wallet';
            return;
        }

        const account = accounts[0];

        // Validate it's a real Ethereum address (0x + 40 hex chars)
        if (!account || !/^0x[0-9a-fA-F]{40}$/.test(account)) {
            showToast('Invalid wallet address received', 'error');
            connectBtn.innerHTML = '<span class="btn-pulse"></span> Connect Wallet';
            return;
        }

        // ─── Step 3: Init NexusWeb3 if available ───
        if (window.nexusWeb3) {
            try {
                window.nexusWeb3.account = account;
                if (typeof ethers !== 'undefined') {
                    window.nexusWeb3.provider = new ethers.providers.Web3Provider(window.ethereum);
                    window.nexusWeb3.signer = window.nexusWeb3.provider.getSigner();
                }
                window.nexusWeb3.isLive = true;
            } catch (e) { /* not critical */ }
        }

        connectedAccount = account;
        walletConnected = true;

        // ─── Step 4: Update UI ───
        const shortAddr = account.slice(0, 6) + '...' + account.slice(-4);
        connectBtn.innerHTML = `
            <span class="wallet-status-dot" style="width:8px;height:8px;border-radius:50%;background:#00D395;display:inline-block;animation:pulse 2s infinite"></span>
            ${shortAddr}
        `;
        connectBtn.classList.add('connected');

        document.getElementById('walletFullAddr').textContent =
            account.slice(0, 10) + '...' + account.slice(-8);

        // ─── Step 5: Fetch balance ───
        try {
            const balHex = await window.ethereum.request({
                method: 'eth_getBalance',
                params: [account, 'latest']
            });
            const balWei = parseInt(balHex, 16);
            const balBNB = (balWei / 1e18).toFixed(4);
            document.getElementById('walletBalance').textContent = `${balBNB} BNB`;
        } catch (e) {
            document.getElementById('walletBalance').textContent = '— BNB';
        }

        // ─── Step 6: Get chain info ───
        try {
            const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
            const chainId = parseInt(chainIdHex, 16);
            const chainNames = {
                1: 'Ethereum', 56: 'BNB Chain', 97: 'BSC Testnet',
                137: 'Polygon', 42161: 'Arbitrum', 10: 'Optimism'
            };
            document.getElementById('walletChain').textContent = chainNames[chainId] || `Chain ${chainId}`;

            if (chainId !== 56 && chainId !== 97) {
                showToast(`Connected on ${chainNames[chainId] || 'Chain ' + chainId}. Switch to BNB Chain for full functionality.`, 'info');
            }
        } catch (e) { /* ignore */ }

        // Close modal
        walletModal.classList.remove('active');

        // Success toast
        showToast(`✓ Connected via ${walletName}: ${shortAddr}`, 'success');

        // ─── Step 7: Listen for changes ───
        window.ethereum.on('accountsChanged', (newAccounts) => {
            if (newAccounts.length === 0) {
                disconnectWallet();
                showToast('Wallet disconnected by user', 'error');
            } else {
                connectedAccount = newAccounts[0];
                const sa = connectedAccount.slice(0, 6) + '...' + connectedAccount.slice(-4);
                connectBtn.innerHTML = `
                    <span class="wallet-status-dot" style="width:8px;height:8px;border-radius:50%;background:#00D395;display:inline-block;animation:pulse 2s infinite"></span>
                    ${sa}
                `;
                document.getElementById('walletFullAddr').textContent =
                    connectedAccount.slice(0, 10) + '...' + connectedAccount.slice(-8);
                showToast(`Account changed: ${sa}`, 'info');
            }
        });

        window.ethereum.on('chainChanged', (chainId) => {
            const id = parseInt(chainId, 16);
            const chainNames = { 1: 'Ethereum', 56: 'BNB Chain', 97: 'BSC Testnet' };
            showToast(`Switched to ${chainNames[id] || 'Chain ' + id}`, 'info');
            setTimeout(() => window.location.reload(), 1500);
        });

        // Load live contract data
        loadLiveData();

        // Refresh transaction history for this wallet
        renderTransactionTable();
        updateTxCount();
        updateUserPosition();

    } catch (err) {
        console.error('Connection failed:', err);

        if (err.code === 4001) {
            showToast('Connection rejected — you declined in your wallet', 'error');
        } else {
            showToast('Connection failed: ' + (err.message || 'Unknown error'), 'error');
        }

        connectBtn.innerHTML = '<span class="btn-pulse"></span> Connect Wallet';
        connectBtn.classList.remove('connected');
    }
}

function disconnectWallet() {
    walletConnected = false;
    connectedAccount = null;

    const connectBtn = document.getElementById('connectBtn');
    const walletDropdown = document.getElementById('walletDropdown');

    connectBtn.innerHTML = '<span class="btn-pulse"></span> Connect Wallet';
    connectBtn.classList.remove('connected');
    walletDropdown.classList.remove('active');

    document.getElementById('walletFullAddr').textContent = '0x0000...0000';
    document.getElementById('walletBalance').textContent = '— BNB';
    document.getElementById('walletChain').textContent = 'BNB Chain';

    if (window.nexusWeb3) {
        window.nexusWeb3.disconnect();
    }

    showToast('Wallet disconnected', 'info');
}

async function loadLiveData() {
    const web3 = window.nexusWeb3;
    if (!web3 || !web3.isLive) return;

    try {
        const vaultMetrics = await web3.getVaultMetrics();
        if (vaultMetrics) {
            const tvl = parseFloat(vaultMetrics.totalAssets);
            document.getElementById('totalAssets').textContent = '$' + Math.floor(tvl * 620).toLocaleString();
            document.getElementById('tvlValue').textContent = '$' + Math.floor(tvl * 620).toLocaleString();
        }

        const riskMetrics = await web3.getRiskMetrics();
        if (riskMetrics) {
            updateRiskGauge(riskMetrics.riskScore);
        }

        const strategyMetrics = await web3.getStrategyMetrics();
        if (strategyMetrics) {
            document.getElementById('asterPct').textContent = strategyMetrics.asterAllocation + '%';
            document.getElementById('pancakePct').textContent = strategyMetrics.pancakeAllocation + '%';
        }
    } catch (err) {
        console.log('ℹ️ Using demo data — contracts not deployed yet');
    }
}

// ═══════════════════════════════════════════════════════════
//                    PARTICLE EFFECTS
// ═══════════════════════════════════════════════════════════

function initParticles() {
    const container = document.getElementById('particles');
    if (!container) return;

    for (let i = 0; i < 15; i++) {
        const particle = document.createElement('div');
        particle.style.cssText = `
            position: absolute;
            width: ${Math.random() * 4 + 2}px;
            height: ${Math.random() * 4 + 2}px;
            background: ${Math.random() > 0.5 ? '#F0B90B' : '#00D395'};
            border-radius: 50%;
            opacity: ${Math.random() * 0.5 + 0.2};
            left: ${Math.random() * 100}%;
            top: ${Math.random() * 100}%;
            animation: particleDrift ${Math.random() * 10 + 5}s ease-in-out infinite;
            animation-delay: ${Math.random() * 5}s;
        `;
        container.appendChild(particle);
    }

    const style = document.createElement('style');
    style.textContent = `
        @keyframes particleDrift {
            0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.3; }
            25% { transform: translate(${Math.random() * 40 - 20}px, ${Math.random() * 40 - 20}px) scale(1.5); opacity: 0.6; }
            50% { transform: translate(${Math.random() * 40 - 20}px, ${Math.random() * 40 - 20}px) scale(0.8); opacity: 0.2; }
            75% { transform: translate(${Math.random() * 40 - 20}px, ${Math.random() * 40 - 20}px) scale(1.2); opacity: 0.5; }
        }
    `;
    document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════
//                    SCROLL ANIMATIONS
// ═══════════════════════════════════════════════════════════

function initScrollAnimations() {
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }
            });
        },
        { threshold: 0.1 }
    );

    const elements = document.querySelectorAll(
        '.metric-card, .pillar-card, .flow-step, .risk-gauge-card, .il-shield-card, .auto-stats, .activity-log, .allocation-card, .yield-card, .position-summary, .fund-flow-card, .tx-table-card'
    );

    elements.forEach((el) => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        observer.observe(el);
    });
}

// ═══════════════════════════════════════════════════════════
//                    LEARN BUTTON
// ═══════════════════════════════════════════════════════════

function initLearnButton() {
    const btn = document.getElementById('learnBtn');
    if (btn) {
        btn.addEventListener('click', () => {
            document.getElementById('strategy').scrollIntoView({
                behavior: 'smooth',
                block: 'start',
            });
        });
    }
}

// ═══════════════════════════════════════════════════════════
//                    EXPLORER URL (Chain-Aware)
// ═══════════════════════════════════════════════════════════

function getExplorerBase() {
    try {
        if (window.ethereum) {
            const chainIdHex = window.ethereum.chainId;
            const chainId = parseInt(chainIdHex, 16);
            if (chainId === 56) return 'https://bscscan.com';
            if (chainId === 97) return 'https://testnet.bscscan.com';
        }
    } catch (e) { /* ignore */ }
    return 'https://testnet.bscscan.com'; // default to testnet
}

// ═══════════════════════════════════════════════════════════
//                    TRANSACTION HISTORY MANAGEMENT
//   Dual-source: On-chain events + localStorage backup
// ═══════════════════════════════════════════════════════════

const TX_STORAGE_KEY = 'nexusyield_tx_history';

function getLocalTransactionHistory() {
    try {
        const data = localStorage.getItem(TX_STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch {
        return [];
    }
}

// Backward compat alias
function getTransactionHistory() {
    return getLocalTransactionHistory();
}

function saveTransaction(tx) {
    const history = getLocalTransactionHistory();
    // Avoid duplicate by tx hash
    if (tx.hash && history.some(h => h.hash?.toLowerCase() === tx.hash.toLowerCase())) {
        return; // already saved
    }
    history.unshift(tx); // newest first
    if (history.length > 100) history.pop();
    localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(history));
    renderTransactionTable();
    updateTxCount();
}

/**
 * Fetch on-chain Deposit/Withdraw events from the NexusVault contract.
 * This is the SOURCE OF TRUTH — works even if localStorage was cleared
 * or the browser closed during a previous transaction.
 */
async function fetchOnChainTransactions() {
    if (!connectedAccount || !window.VAULT_ADDRESS || typeof ethers === 'undefined') {
        return [];
    }

    try {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const vault = new ethers.Contract(window.VAULT_ADDRESS, VAULT_ABI, provider);

        // Fetch Deposit events where owner == user
        const depositFilter = vault.filters.Deposit(null, connectedAccount);
        // Fetch Withdraw events where receiver == user
        const withdrawFilter = vault.filters.Withdraw(null, connectedAccount);

        // Query the last ~5000 blocks (adjust if needed)
        const currentBlock = await provider.getBlockNumber();
        const fromBlock = Math.max(0, currentBlock - 50000);

        const [depositEvents, withdrawEvents] = await Promise.all([
            vault.queryFilter(depositFilter, fromBlock, 'latest').catch(() => []),
            vault.queryFilter(withdrawFilter, fromBlock, 'latest').catch(() => []),
        ]);

        const onChainTxs = [];

        for (const evt of depositEvents) {
            const block = await evt.getBlock().catch(() => null);
            onChainTxs.push({
                type: 'deposit',
                amount: parseFloat(ethers.utils.formatEther(evt.args.assets)).toFixed(4),
                shares: parseFloat(ethers.utils.formatEther(evt.args.shares)).toFixed(4),
                hash: evt.transactionHash,
                blockNumber: evt.blockNumber,
                timestamp: block ? block.timestamp * 1000 : Date.now(),
                account: connectedAccount,
                source: 'onchain',
            });
        }

        for (const evt of withdrawEvents) {
            const block = await evt.getBlock().catch(() => null);
            onChainTxs.push({
                type: 'withdraw',
                amount: parseFloat(ethers.utils.formatEther(evt.args.assets)).toFixed(4),
                shares: parseFloat(ethers.utils.formatEther(evt.args.shares)).toFixed(4),
                hash: evt.transactionHash,
                blockNumber: evt.blockNumber,
                timestamp: block ? block.timestamp * 1000 : Date.now(),
                account: connectedAccount,
                source: 'onchain',
            });
        }

        // Sort newest first
        onChainTxs.sort((a, b) => b.timestamp - a.timestamp);

        return onChainTxs;
    } catch (err) {
        console.error('Failed to fetch on-chain transactions:', err);
        return [];
    }
}

/**
 * Merge on-chain events with localStorage records.
 * On-chain is the truth; localStorage fills in any extra metadata.
 */
function mergeTransactions(onChain, local) {
    const merged = new Map();

    // On-chain entries first (source of truth)
    for (const tx of onChain) {
        const key = tx.hash?.toLowerCase();
        if (key) merged.set(key, tx);
    }

    // Add localStorage entries only if NOT already found on-chain
    for (const tx of local) {
        const key = tx.hash?.toLowerCase();
        if (key && !merged.has(key)) {
            merged.set(key, tx);
        } else if (key && merged.has(key)) {
            // Merge extra metadata from localStorage (e.g. gasUsed)
            const existing = merged.get(key);
            if (tx.gasUsed && !existing.gasUsed) existing.gasUsed = tx.gasUsed;
        }
    }

    // Sort newest first
    return Array.from(merged.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

/**
 * Load and render ALL transactions (on-chain + local).
 * Call this after wallet connects.
 */
async function loadAllTransactions() {
    if (!connectedAccount) return;

    showToast('Loading transaction history from blockchain...', 'info');

    const onChain = await fetchOnChainTransactions();
    const local = getLocalTransactionHistory().filter(
        tx => tx.account?.toLowerCase() === connectedAccount.toLowerCase()
    );

    const all = mergeTransactions(onChain, local);

    // Save any new on-chain txs to localStorage for instant loading next time
    const existingHashes = new Set(local.map(t => t.hash?.toLowerCase()));
    for (const tx of onChain) {
        if (tx.hash && !existingHashes.has(tx.hash.toLowerCase())) {
            const history = getLocalTransactionHistory();
            history.push(tx);
            localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(history));
        }
    }

    renderTransactionTable('all', all);
    updateTxCount(all);

    if (onChain.length > 0) {
        showToast(`Found ${onChain.length} transaction(s) on-chain ✓`, 'success');
    }
}

function renderTransactionTable(filter = 'all', providedTxs = null) {
    const tbody = document.getElementById('txTableBody');
    const emptyState = document.getElementById('txEmptyState');
    const table = document.getElementById('txTable');
    if (!tbody) return;

    let txs;
    if (providedTxs) {
        txs = providedTxs;
    } else {
        txs = getLocalTransactionHistory();
        if (connectedAccount) {
            txs = txs.filter(tx => tx.account?.toLowerCase() === connectedAccount.toLowerCase());
        }
    }

    // Filter by type
    if (filter !== 'all') {
        txs = txs.filter(tx => tx.type === filter);
    }

    if (txs.length === 0) {
        tbody.innerHTML = '';
        if (table) table.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
        return;
    }

    if (table) table.style.display = 'table';
    if (emptyState) emptyState.style.display = 'none';

    const explorerBase = getExplorerBase();

    tbody.innerHTML = txs.map(tx => {
        const typeClass = tx.type === 'deposit' ? 'deposit' : 'withdraw';
        const typeIcon = tx.type === 'deposit' ? '📥' : '📤';
        const typeLabel = tx.type === 'deposit' ? 'Deposit' : 'Withdraw';
        const hashShort = tx.hash ? tx.hash.slice(0, 10) + '...' + tx.hash.slice(-6) : '—';
        const hashLink = tx.hash ? `${explorerBase}/tx/${tx.hash}` : '#';
        const timeStr = tx.timestamp ? new Date(tx.timestamp).toLocaleString() : '—';
        const amountStr = tx.amount ? parseFloat(tx.amount).toFixed(4) : '—';
        const sharesStr = tx.shares ? parseFloat(tx.shares).toFixed(4) : '—';
        const sourceTag = tx.source === 'onchain' ? ' 🔗' : '';

        return `
            <tr data-type="${tx.type}">
                <td><span class="tx-type-badge ${typeClass}">${typeIcon} ${typeLabel}</span></td>
                <td class="tx-amount-cell">${amountStr} BNB</td>
                <td class="tx-shares-cell">${sharesStr} nvBNB</td>
                <td><a class="tx-hash-link" href="${hashLink}" target="_blank" rel="noopener">${hashShort} ↗${sourceTag}</a></td>
                <td><span class="tx-status-badge confirmed"><span class="tx-status-dot"></span> Confirmed</span></td>
                <td>${timeStr}</td>
            </tr>
        `;
    }).join('');
}

function updateTxCount(providedTxs = null) {
    const txCountEl = document.getElementById('userTxCount');
    if (!txCountEl) return;

    if (providedTxs) {
        txCountEl.textContent = providedTxs.length;
        return;
    }

    let txs = getLocalTransactionHistory();
    if (connectedAccount) {
        txs = txs.filter(tx => tx.account?.toLowerCase() === connectedAccount.toLowerCase());
    }
    txCountEl.textContent = txs.length;
}

// ═══════════════════════════════════════════════════════════
//                    TRANSACTION RECEIPT MODAL
// ═══════════════════════════════════════════════════════════

function showTransactionReceipt(data) {
    const modal = document.getElementById('txReceiptModal');
    if (!modal) return;

    const explorerBase = getExplorerBase();

    // Update receipt details
    const receiptType = document.getElementById('receiptType');
    const receiptAmount = document.getElementById('receiptAmount');
    const receiptShares = document.getElementById('receiptShares');
    const receiptTxHash = document.getElementById('receiptTxHash');
    const receiptBlock = document.getElementById('receiptBlock');
    const receiptGas = document.getElementById('receiptGas');
    const receiptTime = document.getElementById('receiptTime');
    const receiptStatusText = document.getElementById('receiptStatusText');
    const receiptFundFlow = document.getElementById('receiptFundFlow');
    const receiptViewBscscan = document.getElementById('receiptViewBscscan');

    if (receiptType) {
        receiptType.textContent = data.type === 'deposit' ? '📥 Deposit' : '📤 Withdrawal';
    }
    if (receiptAmount) {
        receiptAmount.textContent = `${parseFloat(data.amount).toFixed(4)} BNB`;
    }
    if (receiptShares) {
        const sharesLabel = data.type === 'deposit' ? 'Shares Received' : 'Shares Burned';
        receiptShares.textContent = `${parseFloat(data.shares).toFixed(4)} nvBNB`;
        // Also update the label
        const sharesRow = receiptShares.closest('.receipt-row');
        if (sharesRow) {
            const label = sharesRow.querySelector('.receipt-label');
            if (label) label.textContent = sharesLabel;
        }
    }
    if (receiptTxHash && data.hash) {
        const hashShort = data.hash.slice(0, 10) + '...' + data.hash.slice(-6);
        receiptTxHash.href = `${explorerBase}/tx/${data.hash}`;
        receiptTxHash.innerHTML = `
            ${hashShort}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/>
                <polyline points="15 3 21 3 21 9"/>
                <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
        `;
    }
    if (receiptBlock) {
        receiptBlock.textContent = data.blockNumber || '—';
    }
    if (receiptGas) {
        receiptGas.textContent = data.gasUsed ? `${parseInt(data.gasUsed).toLocaleString()} gas` : '—';
    }
    if (receiptTime) {
        receiptTime.textContent = data.timestamp ? new Date(data.timestamp).toLocaleString() : new Date().toLocaleString();
    }
    if (receiptStatusText) {
        receiptStatusText.textContent = data.type === 'deposit'
            ? 'Deposit Confirmed! ✓'
            : 'Withdrawal Confirmed! ✓';
    }
    if (receiptFundFlow) {
        // Show fund flow only for deposits
        receiptFundFlow.style.display = data.type === 'deposit' ? 'block' : 'none';
    }
    if (receiptViewBscscan && data.hash) {
        receiptViewBscscan.href = `${explorerBase}/tx/${data.hash}`;
    }

    // Show modal
    modal.classList.add('active');
}

function initTransactionReceipt() {
    const modal = document.getElementById('txReceiptModal');
    const closeBtn = document.getElementById('txReceiptClose');
    const doneBtn = document.getElementById('receiptDoneBtn');

    if (closeBtn) {
        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    }
    if (doneBtn) {
        doneBtn.addEventListener('click', () => modal.classList.remove('active'));
    }
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });
    }
}

// ═══════════════════════════════════════════════════════════
//                    WITHDRAW MODAL
// ═══════════════════════════════════════════════════════════

function initWithdrawModal() {
    const modal = document.getElementById('withdrawModal');
    const openBtn = document.getElementById('withdrawBtn');
    const closeBtn = document.getElementById('withdrawModalClose');
    const withdrawInput = document.getElementById('withdrawAmount');
    const withdrawPreview = document.getElementById('withdrawPreview');
    const withdrawMaxBtn = document.getElementById('withdrawMaxBtn');
    const confirmBtn = document.getElementById('confirmWithdraw');

    if (!modal || !openBtn) return;

    openBtn.addEventListener('click', async () => {
        if (!walletConnected || !connectedAccount) {
            const walletModal = document.getElementById('walletModal');
            if (walletModal) walletModal.classList.add('active');
            showToast('Connect your wallet first to withdraw', 'info');
            return;
        }
        // Load user's nvBNB balance
        await loadWithdrawableBalance();
        modal.classList.add('active');
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    }

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });
    }

    if (withdrawInput && withdrawPreview) {
        withdrawInput.addEventListener('input', () => {
            const value = parseFloat(withdrawInput.value) || 0;
            const bnbValue = (value * ENGINE_STATE.sharePrice).toFixed(4);
            withdrawPreview.textContent = `${bnbValue} BNB`;
        });
    }

    if (withdrawMaxBtn) {
        withdrawMaxBtn.addEventListener('click', () => {
            const balanceEl = document.getElementById('withdrawableBalance');
            if (balanceEl && withdrawInput) {
                withdrawInput.value = balanceEl.textContent;
                withdrawInput.dispatchEvent(new Event('input'));
            }
        });
    }

    if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
            if (!walletConnected || !connectedAccount) {
                showToast('Connect your wallet first', 'info');
                return;
            }

            // ── NETWORK SAFETY CHECK ──
            if (!await requireCorrectNetwork()) return;

            const amount = parseFloat(withdrawInput?.value) || 0;
            if (amount < 0.001) {
                showToast('Enter a valid amount (minimum 0.001 nvBNB)', 'error');
                return;
            }

            if (!window.VAULT_ADDRESS) {
                showToast('Deploy contracts first', 'info');
                return;
            }

            try {
                const provider = new ethers.providers.Web3Provider(window.ethereum);
                const signer = provider.getSigner();
                const amountWei = ethers.utils.parseEther(amount.toString());

                const vault = new ethers.Contract(window.VAULT_ADDRESS, [
                    'function redeem(uint256,address,address) returns (uint256)',
                    'function balanceOf(address) view returns (uint256)',
                    'function convertToAssets(uint256) view returns (uint256)',
                ], signer);

                confirmBtn.textContent = 'Redeeming shares...';
                confirmBtn.style.opacity = '0.7';
                showToast('Redeeming nvBNB shares → WBNB...', 'info');

                const tx = await vault.redeem(amountWei, connectedAccount, connectedAccount);
                const receipt = await tx.wait();

                const assetsReceived = (amount * ENGINE_STATE.sharePrice).toFixed(4);

                // Save to history
                const txData = {
                    type: 'withdraw',
                    amount: assetsReceived,
                    shares: amount.toFixed(4),
                    hash: receipt.transactionHash,
                    blockNumber: receipt.blockNumber,
                    gasUsed: receipt.gasUsed?.toString(),
                    timestamp: Date.now(),
                    account: connectedAccount,
                };
                saveTransaction(txData);

                showToast(`✓ Withdrawn ${assetsReceived} BNB`, 'success');
                modal.classList.remove('active');

                // Show receipt
                showTransactionReceipt(txData);

                // Refresh position
                updateUserPosition();

            } catch (err) {
                console.error('Withdraw failed:', err);
                showToast(err.code === 4001 ? 'Withdrawal cancelled' : 'Withdrawal failed: ' + (err.reason || err.message), 'error');
            } finally {
                confirmBtn.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <path d="M10 16V4m0 0l-4 4m4-4l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                    Withdraw to Wallet
                `;
                confirmBtn.style.opacity = '1';
            }
        });
    }
}

async function loadWithdrawableBalance() {
    if (!connectedAccount || !window.VAULT_ADDRESS) return;
    try {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const signer = provider.getSigner();
        const vault = new ethers.Contract(window.VAULT_ADDRESS, [
            'function balanceOf(address) view returns (uint256)',
        ], signer);
        const shares = await vault.balanceOf(connectedAccount);
        const shareFmt = parseFloat(ethers.utils.formatEther(shares)).toFixed(4);
        const balEl = document.getElementById('withdrawableBalance');
        if (balEl) balEl.textContent = shareFmt;
    } catch (e) {
        console.log('Could not load balance:', e.message);
    }
}

// ═══════════════════════════════════════════════════════════
//                    USER POSITION TRACKING
// ═══════════════════════════════════════════════════════════

async function updateUserPosition() {
    const sharesEl = document.getElementById('userShares');
    const assetsEl = document.getElementById('userAssets');
    const profitEl = document.getElementById('userProfit');
    const hintEl = document.getElementById('posConnectHint');

    if (!connectedAccount) {
        if (hintEl) hintEl.style.display = 'inline-block';
        return;
    }

    if (hintEl) hintEl.style.display = 'none';

    if (!window.VAULT_ADDRESS || typeof ethers === 'undefined') return;

    try {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const signer = provider.getSigner();
        const vault = new ethers.Contract(window.VAULT_ADDRESS, [
            'function balanceOf(address) view returns (uint256)',
            'function convertToAssets(uint256) view returns (uint256)',
        ], signer);

        const shares = await vault.balanceOf(connectedAccount);
        const assets = await vault.convertToAssets(shares);

        const sharesFmt = parseFloat(ethers.utils.formatEther(shares)).toFixed(4);
        const assetsFmt = parseFloat(ethers.utils.formatEther(assets)).toFixed(4);

        if (sharesEl) sharesEl.textContent = sharesFmt;
        if (assetsEl) assetsEl.textContent = assetsFmt;

        // Calculate profit: current value - total deposited
        const txs = getTransactionHistory().filter(tx =>
            tx.account?.toLowerCase() === connectedAccount.toLowerCase()
        );
        let totalDeposited = 0;
        let totalWithdrawn = 0;
        txs.forEach(tx => {
            if (tx.type === 'deposit') totalDeposited += parseFloat(tx.amount || 0);
            if (tx.type === 'withdraw') totalWithdrawn += parseFloat(tx.amount || 0);
        });
        const currentValue = parseFloat(assetsFmt);
        const profit = currentValue + totalWithdrawn - totalDeposited;
        if (profitEl) {
            profitEl.textContent = (profit >= 0 ? '+' : '') + profit.toFixed(4);
            profitEl.className = profit >= 0 ? 'position-stat-value accent-green' : 'position-stat-value';
            profitEl.style.color = profit >= 0 ? '' : '#ff6b6b';
        }
    } catch (e) {
        console.log('Position check:', e.message);
    }
}

// ═══════════════════════════════════════════════════════════
//                    TX FILTER BUTTONS
// ═══════════════════════════════════════════════════════════

function initTxFilters() {
    const filterBtns = document.querySelectorAll('.tx-filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderTransactionTable(btn.dataset.filter);
        });
    });
}

// ═══════════════════════════════════════════════════════════
//                    VAULT ADDRESS DISPLAY
// ═══════════════════════════════════════════════════════════

function initVaultAddressDisplay() {
    const el = document.getElementById('vaultAddrShort');
    if (el && window.VAULT_ADDRESS) {
        el.textContent = window.VAULT_ADDRESS.slice(0, 6) + '...' + window.VAULT_ADDRESS.slice(-4);
    }
}

// ═══════════════════════════════════════════════════════════
//                    INITIALIZATION
// ═══════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initCounterAnimations();
    initModal();
    initWalletConnect();
    initParticles();
    initScrollAnimations();
    initLearnButton();
    populateActivityLog();
    initTransactionReceipt();
    initWithdrawModal();
    initTxFilters();
    initVaultAddressDisplay();
    renderTransactionTable();

    // Start live simulation after 3 seconds
    setTimeout(() => {
        simulateLiveUpdates();
    }, 3000);

    // Initial risk gauge
    updateRiskGauge(ENGINE_STATE.riskScore);
});
