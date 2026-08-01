import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { getContract, isWalletDisconnected } from "../contract/contract";
import Toast from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { MapPin, Calendar, Coins, Users, Sparkles, RefreshCw, Ticket as TicketIcon } from "lucide-react";

function Home() {
  const [events, setEvents] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [buyingId, setBuyingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const { toast, showToast, clearToast } = useToast();

  const loadEvents = useCallback(async () => {
    try {
      setErrorMessage("");
      const contract = await getContract();
      if (!contract) return;

      const total = await contract.totalEvents();
      const list = [];

      for (let i = 1; i <= Number(total); i++) {
        try {
          const e = await contract["getEvent(uint256)"](i);
          list.push({
            id: Number(e[0]),
            name: e[1],
            location: e[2],
            date: Number(e[3]),
            price: ethers.formatEther(e[4]),
            capacity: Number(e[5]),
            sold: Number(e[6]),
            active: e[9],
          });
        } catch (eErr) {
          console.error(`Error loading event #${i}`, eErr);
        }
      }

      setEvents(list);
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  // Load once and listen for live contract updates
  useEffect(() => {
    let contractInstance;

    async function init() {
      await loadEvents();
      contractInstance = await getContract();
      if (contractInstance) {
        contractInstance.on("TicketMinted", loadEvents);
        contractInstance.on("EventCreated", loadEvents);
      }
    }

    init();

    return () => {
      if (contractInstance) {
        contractInstance.removeAllListeners("TicketMinted");
        contractInstance.removeAllListeners("EventCreated");
      }
    };
  }, [loadEvents]);

  const buyTicket = async (eventId, price) => {
    if (isWalletDisconnected()) {
      showToast("Please connect your wallet first", "error");
      return;
    }

    try {
      setBuyingId(eventId);
      const contract = await getContract();
      if (!contract) return;

      const tx = await contract.mintTicket(eventId, {
        value: ethers.parseEther(price.toString()),
      });

      await tx.wait();
      showToast("Ticket purchased successfully!", "success");
    } catch (err) {
      console.error(err);
      showToast(err?.reason || "Transaction failed or rejected", "error");
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <div className="space-y-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Toast toast={toast} onClose={clearToast} />

      {/* Split-Screen Hero Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pt-4">
        
        {/* Left Side: Title & Tagline */}
        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Decentralized Ticketing Protocol</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
            Secure Event Access, <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-500 bg-clip-text text-transparent">Powered by Blockchain</span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg max-w-xl mx-auto lg:mx-0 leading-relaxed">
            Browse immutable events, mint NFT access tokens directly on-chain, and experience decentralized, trustless door verification.
          </p>
        </div>

        {/* Right Side: Professional NFT Ticket Preview Card */}
        <div className="lg:col-span-5">
          <div className="relative rounded-2xl p-1 bg-gradient-to-tr from-violet-600/50 to-fuchsia-600/50 shadow-2xl shadow-violet-600/20">
            <div className="bg-slate-900 rounded-xl p-6 overflow-hidden relative border border-slate-800 space-y-4">
              
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center space-x-2">
                  <TicketIcon className="w-5 h-5 text-violet-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">Digital Access Pass</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                  VERIFIED NFT
                </span>
              </div>

              <div className="py-2 space-y-2">
                <p className="text-xs text-slate-400 uppercase font-semibold">Featured Event</p>
                <h3 className="text-xl font-extrabold text-white">Web3 Global Summit 2026</h3>
                <p className="text-xs text-violet-300 font-mono">Token ID: #104 • Sepolia Network</p>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Status: Active & Unscanned</span>
                <span className="font-mono text-emerald-400 font-bold">0.05 ETH</span>
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* Events Marketplace Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <h2 className="text-xl font-bold text-white">
            Live Events Marketplace
          </h2>
          <button 
            onClick={() => { setLoading(true); loadEvents(); }}
            className="flex items-center space-x-1.5 text-xs text-slate-400 hover:text-violet-400 transition-colors bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Feed</span>
          </button>
        </div>

        {errorMessage && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 p-4 rounded-xl text-sm">
            <p className="font-bold">Error loading events from network:</p>
            <p className="font-mono mt-1 text-xs break-all">{errorMessage}</p>
          </div>
        )}

        {loading ? (
          <div className="grid md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="glass-card p-6 h-72 animate-pulse space-y-4">
                <div className="h-6 bg-slate-800 rounded-md w-3/4"></div>
                <div className="space-y-3 pt-4">
                  <div className="h-4 bg-slate-800 rounded-md w-full"></div>
                  <div className="h-4 bg-slate-800 rounded-md w-2/3"></div>
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-20 glass-card border-dashed">
            <p className="text-slate-400 font-medium">No events found on-chain.</p>
            <p className="text-xs text-slate-500 mt-1">Authorized organizers can list new events via the Organizer Hub.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {events.map((event) => {
              const isSoldOut = event.sold >= event.capacity;
              const progressPercentage = Math.min(100, (event.sold / event.capacity) * 100);

              return (
                <div
                  key={event.id}
                  className="glass-card glass-card-hover p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <h3 className="text-xl font-bold text-slate-100 tracking-tight leading-snug">
                        {event.name}
                      </h3>
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider shrink-0 ${
                        event.active && !isSoldOut 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {event.active ? (isSoldOut ? "Sold Out" : "Live") : "Ended"}
                      </span>
                    </div>

                    <div className="space-y-2.5 text-sm text-slate-300">
                      <div className="flex items-center">
                        <MapPin className="w-4 h-4 mr-2.5 text-violet-400 shrink-0" /> 
                        <span className="truncate">{event.location}</span>
                      </div>
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-2.5 text-violet-400 shrink-0" /> 
                        <span>{new Date(event.date * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                      </div>
                      <div className="flex items-center text-violet-300 font-semibold">
                        <Coins className="w-4 h-4 mr-2.5 text-violet-400 shrink-0" /> 
                        <span>{event.price} ETH</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-5 border-t border-slate-800/80 space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span className="flex items-center">
                          <Users className="w-3.5 h-3.5 mr-1.5 text-slate-500" /> Minted Capacity
                        </span>
                        <span className="font-mono font-medium text-slate-300">{event.sold} / {event.capacity}</span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-slate-800">
                        <div 
                          className="bg-gradient-to-r from-violet-600 to-fuchsia-600 h-full rounded-full transition-all duration-500" 
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => buyTicket(event.id, event.price)}
                      disabled={!event.active || isSoldOut || buyingId === event.id}
                      className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-slate-950 disabled:text-slate-600 disabled:border-slate-800 disabled:border py-2.5 rounded-xl font-bold text-white text-sm transition-all shadow-lg shadow-violet-600/20 active:scale-98 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {buyingId === event.id
                        ? "Confirming Tx..."
                        : !event.active
                          ? "Event Inactive"
                          : isSoldOut
                            ? "Sold Out"
                            : "Buy Ticket (Mint NFT)"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Home;