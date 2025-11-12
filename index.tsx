import React, { useState, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom/client';

// Fix: Augment the Window interface to declare `ethers`, `ethereum`, and `okxwallet` properties. This resolves TypeScript errors as these properties are injected by browser wallet extensions and are not part of the standard `window` object type.
declare global {
    interface Window {
        ethers: any;
        ethereum: any;
        okxwallet: any;
    }
}

const { ethers } = window;

// --- KONFIGURASI JARINGAN & KONTRAK ---
const PHAROS_CONFIG = {
    CHAIN_ID: '0xa8231', // 688689
    CHAIN_NAME: 'Pharos Atlantic Testnet',
    RPC_URL: 'https://atlantic.dplabs-internal.com',
    SYMBOL: 'PHRS',
    EXPLORER_URL: 'https://pharos-atlantic-testnet.socialscan.io',
};

const NATIVE_COIN = { address: 'native', symbol: 'PHRS', name: 'Pharos', decimals: 18 };
const WPHRS_ADDRESS = '0x838800b758277cc111b2d48ab01e5e164f8e9471';

const POPULAR_TOKENS = [
    NATIVE_COIN,
    { address: '0xe7e84b8b4f39c507499c40b4ac199b050e2882d5', symbol: 'USDT', name: 'Tether USD', decimals: 6 },
    { address: '0x0c64f03eea5c30946d5c55b4b532d08ad74638a4', symbol: 'WBTC', name: 'Wrapped BTC', decimals: 8 },
    { address: WPHRS_ADDRESS, symbol: 'WPHRS', name: 'Wrapped PHRS', decimals: 18 },
    { address: '0xe0be08c77f415f577a1b3a9ad7a1df1479564ec8', symbol: 'USDC', name: 'USD Coin', decimals: 6 },
];

const SIMPLE_ROUTER_ADDRESS = '0xf24bCcBF91B0C56b27B7A2C3a0802F77cA79d4cB';
// Diperbarui ke ABI Router gaya Uniswap V2 yang lebih standar untuk mendukung fungsionalitas koin native
const SIMPLE_ROUTER_ABI = [
    {"inputs":[{"internalType":"address","name":"_factory","type":"address"},{"internalType":"address","name":"_WETH","type":"address"}],"stateMutability":"nonpayable","type":"constructor"},
    {"inputs":[],"name":"WETH","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
    {"inputs":[{"internalType":"address","name":"tokenA","type":"address"},{"internalType":"address","name":"tokenB","type":"address"},{"internalType":"uint256","name":"amountADesired","type":"uint256"},{"internalType":"uint256","name":"amountBDesired","type":"uint256"},{"internalType":"uint256","name":"amountAMin","type":"uint256"},{"internalType":"uint256","name":"amountBMin","type":"uint256"},{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"deadline","type":"uint256"}],"name":"addLiquidity","outputs":[{"internalType":"uint256","name":"amountA","type":"uint256"},{"internalType":"uint256","name":"amountB","type":"uint256"},{"internalType":"uint256","name":"liquidity","type":"uint256"}],"stateMutability":"nonpayable","type":"function"},
    {"inputs":[{"internalType":"address","name":"token","type":"address"},{"internalType":"uint256","name":"amountTokenDesired","type":"uint256"},{"internalType":"uint256","name":"amountTokenMin","type":"uint256"},{"internalType":"uint256","name":"amountETHMin","type":"uint256"},{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"deadline","type":"uint256"}],"name":"addLiquidityETH","outputs":[{"internalType":"uint256","name":"amountToken","type":"uint256"},{"internalType":"uint256","name":"amountETH","type":"uint256"},{"internalType":"uint256","name":"liquidity","type":"uint256"}],"stateMutability":"payable","type":"function"},
    {"inputs":[],"name":"factory","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
    {"inputs":[{"internalType":"uint256","name":"amountOut","type":"uint256"},{"internalType":"address[]","name":"path","type":"address[]"}],"name":"getAmountsIn","outputs":[{"internalType":"uint256[]","name":"amounts","type":"uint256[]"}],"stateMutability":"view","type":"function"},
    {"inputs":[{"internalType":"uint256","name":"amountIn","type":"uint256"},{"internalType":"address[]","name":"path","type":"address[]"}],"name":"getAmountsOut","outputs":[{"internalType":"uint256[]","name":"amounts","type":"uint256[]"}],"stateMutability":"view","type":"function"},
    {"inputs":[{"internalType":"uint256","name":"amountOutMin","type":"uint256"},{"internalType":"address[]","name":"path","type":"address[]"},{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"deadline","type":"uint256"}],"name":"swapExactETHForTokens","outputs":[{"internalType":"uint256[]","name":"amounts","type":"uint256[]"}],"stateMutability":"payable","type":"function"},
    {"inputs":[{"internalType":"uint256","name":"amountIn","type":"uint256"},{"internalType":"uint256","name":"amountOutMin","type":"uint256"},{"internalType":"address[]","name":"path","type":"address[]"},{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"deadline","type":"uint256"}],"name":"swapExactTokensForETH","outputs":[{"internalType":"uint256[]","name":"amounts","type":"uint256[]"}],"stateMutability":"nonpayable","type":"function"},
    {"inputs":[{"internalType":"uint256","name":"amountIn","type":"uint256"},{"internalType":"uint256","name":"amountOutMin","type":"uint256"},{"internalType":"address[]","name":"path","type":"address[]"},{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"deadline","type":"uint256"}],"name":"swapExactTokensForTokens","outputs":[{"internalType":"uint256[]","name":"amounts","type":"uint256[]"}],"stateMutability":"nonpayable","type":"function"}
];

const ERC20_ABI = [{"constant":true,"inputs":[{"name":"_owner","type":"address"}],"name":"balanceOf","outputs":[{"name":"balance","type":"uint256"}],"type":"function"}, {"constant":false,"inputs":[{"name":"_spender","type":"address"},{"name":"_value","type":"uint256"}],"name":"approve","outputs":[{"name":"success","type":"bool"}],"type":"function"}, {"constant":true,"inputs":[],"name":"decimals","outputs":[{"name":"","type":"uint8"}],"payable":false,"stateMutability":"view","type":"function"}, {"constant":true,"inputs":[],"name":"symbol","outputs":[{"name":"","type":"string"}],"payable":false,"stateMutability":"view","type":"function"}];


// --- Helper Components & Functions ---

const Spinner = () => (
  <svg className="spinner" viewBox="0 0 50 50"><circle className="path" cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle></svg>
);

const formatAddress = (address) => `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;

const fetchBalance = async (token, wallet) => {
    if (!wallet.signer) return '0.0';
    try {
        if (token.address === 'native') {
            const balance = await wallet.provider.getBalance(wallet.account);
            return ethers.utils.formatEther(balance);
        } else {
            const tokenContract = new ethers.Contract(token.address, ERC20_ABI, wallet.signer);
            const balance = await tokenContract.balanceOf(wallet.account);
            return ethers.utils.formatUnits(balance, token.decimals);
        }
    } catch (e) {
        console.error(`Gagal mengambil saldo untuk ${token.symbol}`, e);
        return '0.0';
    }
};

const TokenSelectModal = ({ isOpen, onClose, onSelectToken, wallet }) => {
    const [balances, setBalances] = useState({});
    const [search, setSearch] = useState('');
    const [customToken, setCustomToken] = useState(null);
    const [isFetchingCustom, setIsFetchingCustom] = useState(false);

    useEffect(() => {
        if (!isOpen || !wallet.signer) return;

        const fetchAllBalances = async () => {
            const newBalances = {};
            for (const token of POPULAR_TOKENS) {
                newBalances[token.address] = await fetchBalance(token, wallet);
            }
            setBalances(newBalances);
        };
        fetchAllBalances();
    }, [isOpen, wallet.signer, wallet.account]);

    const handleSearchChange = async (value) => {
        setSearch(value);
        setCustomToken(null);
        if (ethers.utils.isAddress(value)) {
            setIsFetchingCustom(true);
            try {
                const tokenContract = new ethers.Contract(value, ERC20_ABI, wallet.provider);
                const symbol = await tokenContract.symbol();
                const decimals = await tokenContract.decimals();
                const name = symbol;
                setCustomToken({ address: value, symbol, decimals, name });
            } catch (e) {
                 setCustomToken({ address: value, symbol: 'Tidak Dikenal', decimals: 18, name: 'Token Kustom' });
            } finally {
                setIsFetchingCustom(false);
            }
        }
    };
    
    if (!isOpen) return null;

    const filteredTokens = POPULAR_TOKENS.filter(t =>
        t.symbol.toLowerCase().includes(search.toLowerCase()) ||
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.address.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <h3>Pilih Token</h3>
                <input
                    type="text"
                    placeholder="Cari nama atau tempel alamat"
                    className="modal-search"
                    value={search}
                    onChange={e => handleSearchChange(e.target.value)}
                />
                <div className="modal-token-list">
                    {filteredTokens.map(token => (
                        <div key={token.address} className="modal-token-item" onClick={() => onSelectToken(token)}>
                            <span><strong>{token.symbol}</strong><br/><small>{token.name}</small></span>
                            <span>{parseFloat(balances[token.address] || 0).toFixed(4)}</span>
                        </div>
                    ))}
                    {customToken && !POPULAR_TOKENS.find(t => t.address.toLowerCase() === customToken.address.toLowerCase()) && (
                         <div className="modal-token-item" onClick={() => onSelectToken(customToken)}>
                            <span><strong>{isFetchingCustom ? <Spinner/> : customToken.symbol}</strong><br/><small>{formatAddress(customToken.address)}</small></span>
                            <span></span>
                         </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- Core Components ---

const SwapComponent = ({ wallet }) => {
    const [selectedTokenA, setSelectedTokenA] = useState(null);
    const [selectedTokenB, setSelectedTokenB] = useState(null);
    const [amountA, setAmountA] = useState('');
    const [balanceA, setBalanceA] = useState('0.0');
    const [balanceB, setBalanceB] = useState('0.0');
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [tokenSelectTarget, setTokenSelectTarget] = useState(null);
    
    const updateBalance = useCallback(async () => {
        if (selectedTokenA) setBalanceA(await fetchBalance(selectedTokenA, wallet));
        else setBalanceA('0.0');
        if (selectedTokenB) setBalanceB(await fetchBalance(selectedTokenB, wallet));
        else setBalanceB('0.0');
    }, [wallet, selectedTokenA, selectedTokenB]);

    useEffect(() => {
        updateBalance();
    }, [updateBalance]);
    
    const openTokenSelector = (target) => {
        setTokenSelectTarget(target);
        setIsModalOpen(true);
    };

    const handleTokenSelect = (token) => {
        if (tokenSelectTarget === 'A') {
            setSelectedTokenA(token);
        } else {
            setSelectedTokenB(token);
        }
        setIsModalOpen(false);
    };

    const handleSwap = async () => {
        if (!wallet.signer || !selectedTokenA || !selectedTokenB || !amountA) {
            setMessage('Harap pilih token dan masukkan jumlah.');
            return;
        }
        setIsLoading(true);
        setMessage('');
        try {
            const routerContract = new ethers.Contract(SIMPLE_ROUTER_ADDRESS, SIMPLE_ROUTER_ABI, wallet.signer);
            const deadline = Math.floor(Date.now() / 1000) + 60 * 20; // 20 menit

            // Kasus 1: PHRS -> Token ERC20
            if (selectedTokenA.address === 'native') {
                const amountIn = ethers.utils.parseEther(amountA);
                const path = [WPHRS_ADDRESS, selectedTokenB.address];
                setMessage('Memproses pertukaran PHRS ke Token...');
                const swapTx = await routerContract.swapExactETHForTokens(
                    0, // amountOutMin
                    path,
                    wallet.account,
                    deadline,
                    { value: amountIn }
                );
                await swapTx.wait();
            }
            // Kasus 2: Token ERC20 -> PHRS
            else if (selectedTokenB.address === 'native') {
                const amountIn = ethers.utils.parseUnits(amountA, selectedTokenA.decimals);
                const path = [selectedTokenA.address, WPHRS_ADDRESS];
                const tokenContractA = new ethers.Contract(selectedTokenA.address, ERC20_ABI, wallet.signer);
                
                setMessage('Meminta persetujuan token...');
                const approvalTx = await tokenContractA.approve(SIMPLE_ROUTER_ADDRESS, amountIn);
                await approvalTx.wait();

                setMessage('Memproses pertukaran Token ke PHRS...');
                const swapTx = await routerContract.swapExactTokensForETH(
                    amountIn,
                    0, // amountOutMin
                    path,
                    wallet.account,
                    deadline
                );
                await swapTx.wait();
            }
            // Kasus 3: Token ERC20 -> Token ERC20
            else {
                const amountIn = ethers.utils.parseUnits(amountA, selectedTokenA.decimals);
                const path = [selectedTokenA.address, selectedTokenB.address];
                const tokenContractA = new ethers.Contract(selectedTokenA.address, ERC20_ABI, wallet.signer);

                setMessage('Meminta persetujuan token...');
                const approvalTx = await tokenContractA.approve(SIMPLE_ROUTER_ADDRESS, amountIn);
                await approvalTx.wait();

                setMessage('Memproses pertukaran...');
                const swapTx = await routerContract.swapExactTokensForTokens(
                    amountIn,
                    0, // amountOutMin
                    path,
                    wallet.account,
                    deadline
                );
                await swapTx.wait();
            }
            
            setMessage('Pertukaran berhasil!');
            setAmountA('');
            updateBalance();
        } catch (error) {
            console.error('Swap gagal:', error);
            setMessage(`Error: ${error.reason || error.message}`);
        }
        setIsLoading(false);
    };
    
    return (
        <>
        <TokenSelectModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSelectToken={handleTokenSelect} wallet={wallet} />
        <div className="dex-card">
            <h2>Tukar Token</h2>
            <p>Pertukaran token instan di Pharos Oasis.</p>
             <div className="token-input-container">
                <div className="token-input-header">
                    <span>Dari</span>
                     <span className="balance-text">Saldo: {parseFloat(balanceA).toFixed(4)}</span>
                </div>
                <div className="token-input-body">
                    <input type="number" placeholder="0.0" value={amountA} onChange={e => setAmountA(e.target.value)} className="token-amount-input" />
                    <button className="token-select-button" onClick={() => openTokenSelector('A')}>
                        {selectedTokenA ? selectedTokenA.symbol : 'Pilih Token'} <span className="arrow-down">▼</span>
                    </button>
                </div>
            </div>
            <div className="swap-arrow">↓</div>
            <div className="token-input-container">
                 <div className="token-input-header">
                    <span>Ke</span>
                    <span className="balance-text">Saldo: {parseFloat(balanceB).toFixed(4)}</span>
                </div>
                 <div className="token-input-body">
                     <div className="token-output-placeholder">0.0</div>
                     <button className="token-select-button" onClick={() => openTokenSelector('B')}>
                        {selectedTokenB ? selectedTokenB.symbol : 'Pilih Token'} <span className="arrow-down">▼</span>
                    </button>
                </div>
            </div>
            
            <button onClick={handleSwap} disabled={isLoading || !wallet.signer} className="main-button">
                {isLoading ? <Spinner /> : (wallet.signer ? 'Tukar' : 'Hubungkan Dompet')}
            </button>
            {message && <p className="message">{message}</p>}
        </div>
        </>
    );
};

const PoolComponent = ({ wallet }) => {
    const [selectedTokenA, setSelectedTokenA] = useState(null);
    const [selectedTokenB, setSelectedTokenB] = useState(null);
    const [amountA, setAmountA] = useState('');
    const [amountB, setAmountB] = useState('');
    const [balanceA, setBalanceA] = useState('0.0');
    const [balanceB, setBalanceB] = useState('0.0');
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [tokenSelectTarget, setTokenSelectTarget] = useState(null);

    const updateBalance = useCallback(async () => {
        if (selectedTokenA) setBalanceA(await fetchBalance(selectedTokenA, wallet));
        else setBalanceA('0.0');
        if (selectedTokenB) setBalanceB(await fetchBalance(selectedTokenB, wallet));
        else setBalanceB('0.0');
    }, [wallet, selectedTokenA, selectedTokenB]);

    useEffect(() => {
        updateBalance();
    }, [updateBalance]);
    
    const openTokenSelector = (target) => {
        setTokenSelectTarget(target);
        setIsModalOpen(true);
    };

    const handleTokenSelect = (token) => {
        if (tokenSelectTarget === 'A') {
            setSelectedTokenA(token);
        } else {
            setSelectedTokenB(token);
        }
        setIsModalOpen(false);
    };

    const handleAddLiquidity = async () => {
        if (!wallet.signer || !selectedTokenA || !selectedTokenB || !amountA || !amountB) {
            setMessage('Harap pilih token dan isi semua jumlah.');
            return;
        }
        setIsLoading(true);
        setMessage('');
        try {
            const routerContract = new ethers.Contract(SIMPLE_ROUTER_ADDRESS, SIMPLE_ROUTER_ABI, wallet.signer);
            const deadline = Math.floor(Date.now() / 1000) + 60 * 20; // 20 menit

            // Kasus 1: Salah satu token adalah PHRS
            if (selectedTokenA.address === 'native' || selectedTokenB.address === 'native') {
                const nativeToken = selectedTokenA.address === 'native' ? selectedTokenA : selectedTokenB;
                const erc20Token = selectedTokenA.address === 'native' ? selectedTokenB : selectedTokenA;
                const nativeAmount = selectedTokenA.address === 'native' ? amountA : amountB;
                const erc20Amount = selectedTokenA.address === 'native' ? amountB : amountA;

                const amountTokenDesired = ethers.utils.parseUnits(erc20Amount, erc20Token.decimals);
                const amountPHRS = ethers.utils.parseEther(nativeAmount);

                const tokenContract = new ethers.Contract(erc20Token.address, ERC20_ABI, wallet.signer);
                setMessage(`Meminta persetujuan ${erc20Token.symbol}...`);
                const approvalTx = await tokenContract.approve(SIMPLE_ROUTER_ADDRESS, amountTokenDesired);
                await approvalTx.wait();

                setMessage('Menambahkan likuiditas...');
                const addLiqTx = await routerContract.addLiquidityETH(
                    erc20Token.address,
                    amountTokenDesired,
                    0, // amountTokenMin
                    0, // amountETHMin
                    wallet.account,
                    deadline,
                    { value: amountPHRS }
                );
                await addLiqTx.wait();
            }
            // Kasus 2: Kedua token adalah ERC20
            else {
                const amountInA = ethers.utils.parseUnits(amountA, selectedTokenA.decimals);
                const amountInB = ethers.utils.parseUnits(amountB, selectedTokenB.decimals);
                const tokenContractA = new ethers.Contract(selectedTokenA.address, ERC20_ABI, wallet.signer);
                const tokenContractB = new ethers.Contract(selectedTokenB.address, ERC20_ABI, wallet.signer);

                setMessage(`Meminta persetujuan ${selectedTokenA.symbol}...`);
                const approvalTxA = await tokenContractA.approve(SIMPLE_ROUTER_ADDRESS, amountInA);
                await approvalTxA.wait();
                
                setMessage(`Meminta persetujuan ${selectedTokenB.symbol}...`);
                const approvalTxB = await tokenContractB.approve(SIMPLE_ROUTER_ADDRESS, amountInB);
                await approvalTxB.wait();

                setMessage('Menambahkan likuiditas...');
                const addLiqTx = await routerContract.addLiquidity(
                    selectedTokenA.address,
                    selectedTokenB.address,
                    amountInA,
                    amountInB,
                    0, // amountAMin
                    0, // amountBMin
                    wallet.account,
                    deadline
                );
                await addLiqTx.wait();
            }

            setMessage('Likuiditas berhasil ditambahkan!');
            setAmountA('');
            setAmountB('');
            updateBalance();

        } catch (error) {
            console.error('Gagal menambah likuiditas:', error);
            setMessage(`Error: ${error.reason || error.message}`);
        }
        setIsLoading(false);
    };
    
    return (
        <>
        <TokenSelectModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSelectToken={handleTokenSelect} wallet={wallet} />
        <div className="dex-card">
            <h2>Tambah Likuiditas</h2>
            <p>Dapatkan imbalan dengan menyediakan likuiditas.</p>
            
            <div className="token-input-container">
                <div className="token-input-header">
                    <span>Token A</span>
                    <span className="balance-text">Saldo: {parseFloat(balanceA).toFixed(4)}</span>
                </div>
                <div className="token-input-body">
                    <input type="number" placeholder="0.0" value={amountA} onChange={e => setAmountA(e.target.value)} className="token-amount-input" />
                     <button className="token-select-button" onClick={() => openTokenSelector('A')}>
                        {selectedTokenA ? selectedTokenA.symbol : 'Pilih Token'} <span className="arrow-down">▼</span>
                    </button>
                </div>
            </div>

            <div className="swap-arrow">+</div>

             <div className="token-input-container">
                <div className="token-input-header">
                    <span>Token B</span>
                    <span className="balance-text">Saldo: {parseFloat(balanceB).toFixed(4)}</span>
                </div>
                <div className="token-input-body">
                    <input type="number" placeholder="0.0" value={amountB} onChange={e => setAmountB(e.target.value)} className="token-amount-input" />
                    <button className="token-select-button" onClick={() => openTokenSelector('B')}>
                        {selectedTokenB ? selectedTokenB.symbol : 'Pilih Token'} <span className="arrow-down">▼</span>
                    </button>
                </div>
            </div>

            <button onClick={handleAddLiquidity} disabled={isLoading || !wallet.signer} className="main-button">
                {isLoading ? <Spinner /> : (wallet.signer ? 'Tambah Likuiditas' : 'Hubungkan Dompet')}
            </button>
            {message && <p className="message">{message}</p>}
        </div>
        </>
    );
};


const App = () => {
    const [wallet, setWallet] = useState({ provider: null, signer: null, account: null, chainId: null });
    const [activeTab, setActiveTab] = useState('swap');

    const connectWallet = useCallback(async () => {
        if (window.ethereum || window.okxwallet) {
            try {
                const web3Provider = new ethers.providers.Web3Provider(window.ethereum || window.okxwallet, "any");
                
                await web3Provider.send("eth_requestAccounts", []);
                
                const signer = web3Provider.getSigner();
                const account = await signer.getAddress();
                const network = await web3Provider.getNetwork();

                if (network.chainId !== parseInt(PHAROS_CONFIG.CHAIN_ID, 16)) {
                    try {
                         await web3Provider.send('wallet_switchEthereumChain', [{ chainId: PHAROS_CONFIG.CHAIN_ID }]);
                    } catch (switchError) {
                        if (switchError.code === 4902) {
                            await web3Provider.send('wallet_addEthereumChain', [
                                {
                                    chainId: PHAROS_CONFIG.CHAIN_ID,
                                    chainName: PHAROS_CONFIG.CHAIN_NAME,
                                    rpcUrls: [PHAROS_CONFIG.RPC_URL],
                                    nativeCurrency: {
                                        name: PHAROS_CONFIG.SYMBOL,
                                        symbol: PHAROS_CONFIG.SYMBOL,
                                        decimals: 18
                                    },
                                    blockExplorerUrls: [PHAROS_CONFIG.EXPLORER_URL]
                                }
                            ]);
                        } else {
                            throw switchError;
                        }
                    }
                }
                
                 // Re-instantiate after potential network switch
                 const finalProvider = new ethers.providers.Web3Provider(window.ethereum || window.okxwallet, "any");
                 const finalSigner = finalProvider.getSigner();
                 const finalAccount = await finalSigner.getAddress();
                 const finalNetwork = await finalProvider.getNetwork();

                setWallet({ provider: finalProvider, signer: finalSigner, account: finalAccount, chainId: finalNetwork.chainId });

            } catch (error) {
                console.error("Gagal menghubungkan dompet:", error);
            }
        } else {
            alert('Harap install dompet Web3 seperti MetaMask atau OKX Wallet.');
        }
    }, []);

    const disconnectWallet = () => {
        setWallet({ provider: null, signer: null, account: null, chainId: null });
    };

    useEffect(() => {
        const provider = window.ethereum || window.okxwallet;
        if (!provider) return;

        const handleAccountsChanged = (accounts) => {
            if (accounts.length === 0) {
                disconnectWallet();
            } else {
                connectWallet();
            }
        };

        const handleChainChanged = () => {
            connectWallet();
        };

        provider.on('accountsChanged', handleAccountsChanged);
        provider.on('chainChanged', handleChainChanged);
        
        return () => {
            provider.removeListener('accountsChanged', handleAccountsChanged);
            provider.removeListener('chainChanged', handleChainChanged);
        };
    }, [connectWallet]);

    return (
        <>
        <style>{`
            :root {
                --bg-start: #00A7B3;
                --bg-end: #00E0C6;
                --card-bg: rgba(255, 255, 255, 0.1);
                --text-color: #ffffff;
                --text-secondary-color: rgba(255, 255, 255, 0.7);
                --primary-color: #FFC700;
                --secondary-color: #FFA800;
                --border-color: rgba(255, 255, 255, 0.2);
                --border-radius: 24px;
                --font-family: 'Poppins', sans-serif;
            }
            body {
                margin: 0;
                font-family: var(--font-family);
                color: var(--text-color);
                background-color: var(--bg-start);
                overflow: hidden;
            }
             .background-container {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: linear-gradient(to bottom, var(--bg-start) 0%, var(--bg-end) 100%);
                z-index: -1;
            }
            .wave {
                background: url(data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDBweCIgdmlld0JveD0iMCAwIDEyODAgMTQwIiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxnIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4xKSI+PHBhdGggZD0iTTAgNDMuOTM0QzEwNi4xNTQgNDEuODg1IDIxMy4wNDIgODMuMTE2IDMyMS4xMTIgODguMTA1QzQyOS4xODIgOTMuMDk0IDUwOS4zMzQgNTguMTA0IDYwMi40NzMgNDMuOTM0QzY5NS42MTIgMjkuNzY1IDgwMS4wMjIgNDAuOTk0IDkwNS4xNjcgNjEuMjYxQzEwMDkuMzEzIDgxLjUyOCAxMTM5LjA4IDExNi41MjggMTI4MCAxMTguNDI5VjE0MEgwVjQzLjkzNFoiIGZpbGwtb3BhY2l0eT0iMSIvPjwvZz48L3N2Zz4=);
                position: absolute;
                width: 200%;
                height: 100px;
                animation: wave 10s -3s linear infinite;
                transform: translate3d(0, 0, 0);
                opacity: 0.8;
                bottom: 0;
                left: 0;
            }
            .wave:nth-of-type(2) {
                bottom: -1.25em;
                animation: wave 18s linear reverse infinite;
                opacity: 0.5;
            }
            .wave:nth-of-type(3) {
                bottom: -2.5em;
                animation: wave 20s -1s reverse infinite;
                opacity: 0.3;
            }
            @keyframes wave {
                0% {transform: translateX(0);}
                50% {transform: translateX(-25%);}
                100% {transform: translateX(-50%);}
            }
            #root {
                display: flex;
                flex-direction: column;
                align-items: center;
                padding: 20px;
                min-height: 100vh;
                box-sizing: border-box;
                position: relative;
                z-index: 1;
            }
            .header {
                width: 100%;
                max-width: 1200px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 15px 30px;
                background: var(--card-bg);
                backdrop-filter: blur(20px);
                border-radius: var(--border-radius);
                border: 1px solid var(--border-color);
                margin-bottom: 40px;
                box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
            }
            .logo {
                font-size: 1.8rem;
                font-weight: 700;
                color: var(--text-color);
                text-shadow: 0 2px 4px rgba(0,0,0,0.2);
            }
            .navigation { display: flex; gap: 10px; background: rgba(0,0,0,0.1); border-radius: 18px; padding: 5px; }
            .nav-button {
                background: none; border: none; color: var(--text-secondary-color); font-size: 0.9rem; font-weight: 600; padding: 8px 18px; border-radius: 15px; cursor: pointer; transition: all 0.3s ease;
            }
            .nav-button.active { background-color: var(--primary-color); color: #2C2C2C; }
            .nav-button:not(.active):hover { color: var(--text-color); }
            .wallet-button {
                background-image: linear-gradient(45deg, var(--primary-color) 0%, var(--secondary-color) 100%);
                border: none; color: #2C2C2C; padding: 10px 20px; border-radius: 15px; font-weight: 700; cursor: pointer; transition: all 0.3s ease; box-shadow: 0 4px 15px rgba(255, 199, 0, 0.3);
            }
            .wallet-button:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(255, 199, 0, 0.4); }
            .main-content { width: 100%; max-width: 480px; }
            .dex-card {
                background: var(--card-bg); backdrop-filter: blur(25px); border-radius: var(--border-radius); padding: 30px; border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 20px; box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.15);
            }
            .dex-card h2 { margin: 0; font-size: 1.8rem; color: var(--text-color); text-align: center; }
            .dex-card p { margin: -10px 0 10px 0; color: var(--text-secondary-color); text-align: center; font-size: 0.9rem; }
            .token-input-container { background: rgba(0, 0, 0, 0.2); border-radius: 18px; padding: 15px; }
            .token-input-header { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-secondary-color); margin-bottom: 10px; padding: 0 5px; }
            .token-input-body { display: flex; gap: 10px; align-items: center; }
            .token-select-button {
                background: rgba(255, 255, 255, 0.1); border: 1px solid var(--border-color); padding: 0 15px; border-radius: 12px; cursor: pointer; font-weight: 600; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; flex-shrink: 0; min-width: 140px; height: 50px; color: var(--text-color); transition: background-color 0.2s;
            }
            .token-select-button:hover { background: rgba(255, 255, 255, 0.2); }
            .arrow-down { margin-left: 8px; font-size: 0.8em; color: var(--text-secondary-color); }
            .token-amount-input, .token-output-placeholder {
                background: none; border: none; color: var(--text-color); font-size: 1.8rem; padding: 0 5px; width: 100%; text-align: left; font-weight: 500;
            }
            .token-output-placeholder { color: var(--text-secondary-color); }
            .token-amount-input:focus { outline: none; }
            .swap-arrow { text-align: center; font-size: 1.5rem; color: var(--primary-color); user-select: none; font-weight: bold; }
            .main-button {
                background-image: linear-gradient(45deg, var(--primary-color) 0%, var(--secondary-color) 100%);
                border: none; color: #2C2C2C; padding: 15px; border-radius: 18px; font-weight: 700; cursor: pointer; transition: all 0.3s ease; font-size: 1.1rem; display: flex; justify-content: center; align-items: center; height: 55px; box-shadow: 0 4px 15px rgba(255, 199, 0, 0.3);
            }
            .main-button:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(255, 199, 0, 0.4); }
            .main-button:disabled { background: #555; color: #999; cursor: not-allowed; box-shadow: none; transform: none; }
            .message { font-size: 0.9rem; text-align: center; color: var(--primary-color); word-break: break-word; }
            .spinner { animation: rotate 2s linear infinite; width: 25px; height: 25px; }
            .spinner .path { stroke: #2C2C2C; stroke-linecap: round; animation: dash 1.5s ease-in-out infinite; }
            @keyframes rotate { 100% { transform: rotate(360deg); } }
            @keyframes dash { 0% { stroke-dasharray: 1, 150; stroke-dashoffset: 0; } 50% { stroke-dasharray: 90, 150; stroke-dashoffset: -35; } 100% { stroke-dasharray: 90, 150; stroke-dashoffset: -124; } }
            
            .modal-overlay {
                position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 1000; backdrop-filter: blur(10px);
            }
            .modal-content {
                background: #1e1e1e; padding: 25px; border-radius: var(--border-radius); width: 90%; max-width: 420px; display: flex; flex-direction: column; gap: 15px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); border: 1px solid var(--border-color);
            }
            .modal-content h3 { margin: 0; text-align: center; color: var(--primary-color); }
            .modal-search { width: 100%; padding: 12px; border-radius: 12px; border: 1px solid #444; background: #2a2a2a; font-size: 1rem; box-sizing: border-box; color: var(--text-color); }
            .modal-search:focus { outline: none; border-color: var(--primary-color); }
            .modal-token-list { max-height: 45vh; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; }
            .modal-token-item { display: flex; justify-content: space-between; align-items: center; padding: 12px; border-radius: 12px; cursor: pointer; transition: background-color 0.2s ease; }
            .modal-token-item:hover { background-color: rgba(255,255,255,0.1); }
            .modal-token-item small { color: var(--text-secondary-color); }
        `}</style>
        <header className="header">
            <div className="logo">Pharos Oasis</div>
            <nav className="navigation">
                <button className={`nav-button ${activeTab === 'swap' ? 'active' : ''}`} onClick={() => setActiveTab('swap')}>Swap</button>
                <button className={`nav-button ${activeTab === 'pool' ? 'active' : ''}`} onClick={() => setActiveTab('pool')}>Pool</button>
            </nav>
            {wallet.account ? (
                <button onClick={disconnectWallet} className="wallet-button">{formatAddress(wallet.account)}</button>
            ) : (
                <button onClick={connectWallet} className="wallet-button">Hubungkan Dompet</button>
            )}
        </header>
        <main className="main-content">
            {activeTab === 'swap' && <SwapComponent wallet={wallet} />}
            {activeTab === 'pool' && <PoolComponent wallet={wallet} />}
        </main>
        </>
    );
};

const container = document.getElementById('root');
const root = ReactDOM.createRoot(container);
root.render(<App />);