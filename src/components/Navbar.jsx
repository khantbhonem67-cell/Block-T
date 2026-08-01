import { useState, useEffect, useCallback } from "react";
import { Ticket, Wallet, LogOut } from "lucide-react";
import { ethers } from "ethers";
import { getConnectedAddress } from "../contract/contract";

function Navbar({ activeTab, setActiveTab }) {
  const [address, setAddress] = useState(null);
  const [balance, setBalance] = useState(null);

  const loadWallet = useCallback(async () => {
    if (localStorage.getItem("walletDisconnected") === "true") return;

    const addr = await getConnectedAddress();
    setAddress(addr);

    if (addr && window.ethereum) {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const bal = await provider.getBalance(addr);
      const formatEther = ethers.formatEther || ethers.utils.formatEther;
      setBalance(Number(formatEther(bal)).toFixed(4));
    } else {
      setBalance(null);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await loadWallet();
    };
    init();

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", loadWallet);
      return () => window.ethereum.removeListener("accountsChanged", loadWallet);
    }
  }, [loadWallet]);

  async function connectWallet() {
    localStorage.removeItem("walletDisconnected");
    if (!window.ethereum) {
      alert("Please install MetaMask");
      return;
    }
    try {
      // 🔑 Forces MetaMask to open the account picker / permissions popup
      await window.ethereum.request({
        method: "wallet_requestPermissions",
        params: [{ eth_accounts: {} }],
      });
      await window.ethereum.request({ method: "eth_requestAccounts" });
      loadWallet();
    } catch (err) {
      console.error("User rejected connection prompt", err);
    }
  }

  function disconnectWallet() {
    localStorage.setItem("walletDisconnected", "true");
    setAddress(null);
    setBalance(null);
  }

  // Streamlined to 3 core real-world navigation tabs
  const navItems = [
    { id: "home", label: "Explore" },
    { id: "tickets", label: "My Tickets" },
    { id: "host", label: "Host Portal" },
  ];

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-slate-950/80 border-b border-slate-800/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        
        {/* Brand Logo */}
        <div 
          onClick={() => setActiveTab && setActiveTab("home")}
          className="flex items-center space-x-3 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-violet-600/20 group-hover:scale-105 transition-transform">
            <Ticket className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              BlockTicket
            </span>
            <span className="block text-[10px] tracking-widest uppercase text-violet-400 font-semibold">
              Decentralized Protocol
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center space-x-1 bg-slate-900/50 p-1.5 rounded-full border border-slate-800">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab && setActiveTab(item.id)}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "bg-violet-600 text-white shadow-md shadow-violet-600/20 font-semibold"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Wallet Section */}
        <div>
          {address ? (
            <div className="flex items-center space-x-3 bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl shadow-inner">
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-mono font-medium text-violet-300">
                  {address.substring(0, 6)}...{address.substring(address.length - 4)}
                </span>
              </div>
              {balance && (
                <span className="text-xs font-medium text-slate-400 border-l border-slate-700 pl-3">
                  {balance} ETH
                </span>
              )}
              <button
                onClick={disconnectWallet}
                title="Disconnect Wallet"
                className="text-slate-400 hover:text-red-400 transition-colors border-l border-slate-700 pl-3 flex items-center cursor-pointer"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={connectWallet}
              className="flex items-center space-x-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all shadow-lg shadow-violet-600/20 hover:shadow-violet-600/30 active:scale-95 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span>Connect Wallet</span>
            </button>
          )}
        </div>

      </div>
    </header>
  );
}

export default Navbar;