/**
 * NexusYield — The Self-Driving Yield Engine
 * Frontend Dashboard — Autonomous Protocol Visualization
 */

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
        confirmBtn.addEventListener('click', () => {
            alert('🔗 Connect your wallet first to deposit BNB into the NexusVault.\n\nThis is a demo — on mainnet, this triggers the ERC-4626 deposit function.');
        });
    }
}

// ═══════════════════════════════════════════════════════════
//                    CONNECT WALLET (Web3 Integrated)
// ═══════════════════════════════════════════════════════════

function initWalletConnect() {
    const btn = document.getElementById('connectBtn');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        if (typeof window.ethereum !== 'undefined') {
            try {
                // Use NexusWeb3 module for full integration
                if (window.nexusWeb3) {
                    const account = await window.nexusWeb3.connect();
                    const shortAddr = window.nexusWeb3.getShortAddress();
                    btn.textContent = shortAddr;
                    btn.style.background = 'rgba(0, 211, 149, 0.15)';
                    btn.style.color = '#00D395';
                    btn.style.border = '1px solid rgba(0, 211, 149, 0.3)';

                    // Try to load live data if contracts are deployed
                    loadLiveData();
                } else {
                    // Fallback: basic wallet connect
                    const accounts = await window.ethereum.request({
                        method: 'eth_requestAccounts',
                    });
                    const addr = accounts[0];
                    btn.textContent = addr.slice(0, 6) + '...' + addr.slice(-4);
                    btn.style.background = 'rgba(0, 211, 149, 0.15)';
                    btn.style.color = '#00D395';
                    btn.style.border = '1px solid rgba(0, 211, 149, 0.3)';
                }
            } catch (err) {
                console.error('Wallet connection failed:', err);
            }
        } else {
            alert('No Web3 wallet detected.\nPlease install MetaMask or another BNB Chain compatible wallet.');
        }
    });
}

async function loadLiveData() {
    const web3 = window.nexusWeb3;
    if (!web3 || !web3.isLive) return;

    try {
        // Attempt to read real contract data
        const vaultMetrics = await web3.getVaultMetrics();
        if (vaultMetrics) {
            const tvl = parseFloat(vaultMetrics.totalAssets);
            document.getElementById('totalAssets').textContent = '$' + Math.floor(tvl * 620).toLocaleString();
            document.getElementById('tvlValue').textContent = '$' + Math.floor(tvl * 620).toLocaleString();
            console.log('✅ Live vault data loaded:', vaultMetrics);
        }

        const riskMetrics = await web3.getRiskMetrics();
        if (riskMetrics) {
            updateRiskGauge(riskMetrics.riskScore);
            console.log('✅ Live risk data loaded:', riskMetrics);
        }

        const strategyMetrics = await web3.getStrategyMetrics();
        if (strategyMetrics) {
            document.getElementById('asterPct').textContent = strategyMetrics.asterAllocation + '%';
            document.getElementById('pancakePct').textContent = strategyMetrics.pancakeAllocation + '%';
            console.log('✅ Live strategy data loaded:', strategyMetrics);
        }

        const userPos = await web3.getUserPosition();
        if (userPos) {
            console.log('✅ User position:', userPos);
        }
    } catch (err) {
        // Contracts not deployed yet — continue with demo data
        console.log('ℹ️ Contracts not deployed yet, using demo data');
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

    // Add keyframes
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
        '.metric-card, .pillar-card, .flow-step, .risk-gauge-card, .il-shield-card, .auto-stats, .activity-log, .allocation-card, .yield-card'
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

    // Start live simulation after 3 seconds
    setTimeout(() => {
        simulateLiveUpdates();
    }, 3000);

    // Initial risk gauge
    updateRiskGauge(ENGINE_STATE.riskScore);
});
