import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { CONTRACT_ADDRESS, CONTRACT_ABI, EXPECTED_CHAIN_ID, DEPLOY_BLOCK } from './config/contract';
import './index.css';

export default function App() {
  const [account, setAccount] = useState('');
  const [provider, setProvider] = useState(null);
  const [contract, setContract] = useState(null);
  const [chainId, setChainId] = useState(null);
  
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  
  const [supporters, setSupporters] = useState([]);
  const [isPending, setIsPending] = useState(false);

  const MAX_NOTE_LENGTH = 280;

  const shortenAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  useEffect(() => {
    if (window.ethereum) {
      const initEthers = async () => {
        const browserProvider = new ethers.BrowserProvider(window.ethereum);
        setProvider(browserProvider);
        
        const network = await browserProvider.getNetwork();
        setChainId(Number(network.chainId));

        window.ethereum.on('accountsChanged', (accounts) => {
          if (accounts.length > 0) setAccount(accounts[0]);
          else setAccount('');
        });
        
        window.ethereum.on('chainChanged', (chainIdHex) => {
          setChainId(Number(chainIdHex));
        });

        const roContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, browserProvider);
        setContract(roContract);
      };
      
      initEthers();
    }
  }, []);

  // T1: Wall sourced from decoded event logs (Historical + Live)
  useEffect(() => {
    if (!contract || !provider) return;
    if (CONTRACT_ADDRESS === "0x0000000000000000000000000000000000000000") return;

    const loadWall = async () => {
      try {
        // T1: Historical load via queryFilter
        const filter = contract.filters.TipSent();
        // Use DEPLOY_BLOCK to prevent RPC range limit errors on testnet
        const events = await contract.queryFilter(filter, DEPLOY_BLOCK, "latest");
        
        const historicalSupporters = events.map(event => ({
          supporter: event.args[0],
          amount: event.args[1],
          note: event.args[2],
          timestamp: event.args[3],
          txHash: event.transactionHash
        }));
        
        setSupporters(historicalSupporters.reverse());
      } catch (error) {
        console.error("Error loading historical events:", error);
      }
    };

    loadWall();

    // T1: Live subscription via contract.on
    const onTipSent = (supporter, amount, note, timestamp, eventPayload) => {
      const txHash = eventPayload.log.transactionHash;
      const newEntry = {
        supporter,
        amount,
        note,
        timestamp,
        txHash
      };
      
      setSupporters(prev => {
        if (prev.some(e => e.txHash === txHash)) return prev;
        return [newEntry, ...prev];
      });
    };

    contract.on("TipSent", onTipSent);

    return () => {
      contract.off("TipSent", onTipSent);
    };
  }, [contract, provider]);

  const connectWallet = async () => {
    if (!window.ethereum) {
      setStatus({ type: 'error', message: 'Please install MetaMask or another Web3 wallet.' });
      return;
    }
    try {
      const accounts = await provider.send("eth_requestAccounts", []);
      setAccount(accounts[0]);
      setStatus({ type: '', message: '' });
    } catch (err) {
      // T8: Wallet rejection handling
      if (err.code === 4001) {
        setStatus({ type: 'error', message: 'Transaction cancelled. No tip was sent.' });
      } else {
        setStatus({ type: 'error', message: 'Failed to connect wallet.' });
      }
    }
  };

  const handleTip = async (e) => {
    e.preventDefault();
    setStatus({ type: '', message: '' });

    if (!account) {
      setStatus({ type: 'error', message: 'Please connect your wallet first.' });
      return;
    }

    if (chainId !== EXPECTED_CHAIN_ID) {
      setStatus({ type: 'error', message: 'Please switch to Ethereum Sepolia.' });
      return;
    }

    if (!amount || Number(amount) <= 0) {
      setStatus({ type: 'error', message: 'Please enter a valid ETH amount.' });
      return;
    }

    if (new Blob([note]).size > MAX_NOTE_LENGTH) {
      setStatus({ type: 'error', message: `Note exceeds maximum length of ${MAX_NOTE_LENGTH} bytes.` });
      return;
    }

    try {
      setIsPending(true);
      setStatus({ type: 'info', message: 'Waiting for transaction confirmation...' });

      const signer = await provider.getSigner();
      const contractWithSigner = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      
      const parsedAmount = ethers.parseEther(amount.toString());
      const tx = await contractWithSigner.tip(note, { value: parsedAmount });
      
      const receipt = await tx.wait();
      
      // T9: Receipt status explicitly checked
      if (receipt.status === 1) {
        setStatus({ type: 'success', message: 'Tip sent successfully! Wall will update momentarily.' });
        setAmount('');
        setNote('');
      } else {
        setStatus({ type: 'error', message: 'Transaction reverted. Tip was not recorded.' });
      }
    } catch (error) {
      console.error(error);
      // T8: Wallet-rejection has its own error branch
      if (error.code === 4001 || error.code === 'ACTION_REJECTED') {
        setStatus({ type: 'error', message: 'Transaction cancelled. No tip was sent.' });
      } else if (error.message && error.message.includes('insufficient funds')) {
        setStatus({ type: 'error', message: 'Insufficient funds for tip and gas on Sepolia.' });
      } else if (error.message && error.message.includes('revert')) {
        setStatus({ type: 'error', message: 'Transaction reverted by the contract.' });
      } else {
        setStatus({ type: 'error', message: 'An unknown connection problem occurred. Please try again.' });
      }
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="app-container">
      <header>
        <h1>The Praise Board</h1>
        <p>Support Ifeoma's bus-timetable site with a tip and a public note.</p>
      </header>

      <section className="connect-section glass-card">
        <div>
          {account ? (
            <span className="status-badge connected">
              Connected: {shortenAddress(account)}
            </span>
          ) : (
            <span className="status-badge error">Not Connected</span>
          )}
          
          {chainId && chainId !== EXPECTED_CHAIN_ID && (
            <span className="status-badge error" style={{ marginLeft: '1rem' }}>
              Wrong Network (Please switch to Sepolia)
            </span>
          )}
        </div>
        
        {!account && (
          <button className="btn" onClick={connectWallet}>
            Connect Wallet
          </button>
        )}
      </section>

      {status.message && (
        <div className={`alert ${status.type}`}>
          {status.message}
        </div>
      )}

      <section className="glass-card">
        <form onSubmit={handleTip}>
          <div className="form-group">
            <label>Amount (ETH)</label>
            <input 
              type="number" 
              step="0.0001" 
              placeholder="0.01" 
              value={amount} 
              onChange={(e) => setAmount(e.target.value)} 
              disabled={isPending}
            />
          </div>
          <div className="form-group">
            <label>Note to Ifeoma</label>
            <textarea 
              rows="3" 
              placeholder="Thanks for the timetable site!"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isPending}
            ></textarea>
            <span className={`char-counter ${new Blob([note]).size > MAX_NOTE_LENGTH ? 'limit-reached' : ''}`}>
              {new Blob([note]).size} / {MAX_NOTE_LENGTH} bytes
            </span>
          </div>
          <button type="submit" className="btn" disabled={isPending || !account || chainId !== EXPECTED_CHAIN_ID}>
            {isPending ? 'Sending...' : 'Send Tip'}
          </button>
        </form>
      </section>

      <section className="glass-card">
        <h2 style={{ marginBottom: '1.5rem', color: 'var(--accent-hover)' }}>Supporter Wall</h2>
        
        {supporters.length === 0 ? (
          <div className="empty-state">
            No supporters yet. Be the first to leave a tip.
          </div>
        ) : (
          <div className="supporter-wall">
            {supporters.map((entry) => (
              <div className="supporter-entry" key={entry.txHash}>
                <div className="supporter-meta">
                  <span className="supporter-address">{shortenAddress(entry.supporter)}</span>
                  <span>{new Date(Number(entry.timestamp) * 1000).toLocaleString()}</span>
                </div>
                <div className="supporter-note">"{entry.note}"</div>
                <div className="supporter-amount" style={{ marginTop: '0.75rem', fontSize: '0.9rem' }}>
                  {ethers.formatEther(entry.amount)} ETH
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
