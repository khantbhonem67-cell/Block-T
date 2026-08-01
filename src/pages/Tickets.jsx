import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { getContract, isWalletDisconnected } from "../contract/contract";
import Toast from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { MapPin, Calendar, Coins, UserCircle2, Ticket as TicketIcon, Send, RefreshCw, Wallet } from "lucide-react";

const truncateAddress = (addr) => (addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : "");

function Tickets() {
  const [ticketsList, setTicketsList] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [needsConnect, setNeedsConnect] = useState(false);
  const [transferAddress, setTransferAddress] = useState({});
  const [transferringId, setTransferringId] = useState(null);

  const { toast, showToast, clearToast } = useToast();

  const loadTickets = useCallback(async () => {
    if (isWalletDisconnected() || !window.ethereum) {
      setNeedsConnect(true);
      setTicketsList([]);
      setLoading(false);
      return;
    }

    try {
      setErrorMessage("");
      setNeedsConnect(false);
      setLoading(true);

      const accounts = await window.ethereum.request({ method: "eth_accounts" });
      if (!accounts?.length) {
        setNeedsConnect(true);
        setLoading(false);
        return;
      }
      const myAddress = accounts[0].toLowerCase();

      const contract = await getContract();
      if (!contract) return;

      const total = Number(await contract.totalTickets());
      const myTickets = [];

      for (let i = 1; i <= total; i++) {
        try {
          const t = await contract.getTicket(i);
          const ticketId = Number(t[0]);
          const eventId = Number(t[1]);
          const owner = t[2];
          const checkedIn = t[3];

          if (owner.toLowerCase() !== myAddress) continue;

          let eventName = `Event #${eventId}`;
          let eventLocation = "";
          let eventDate = null;
          let eventPrice = null;

          try {
            const e = await contract["getEvent(uint256)"](eventId);
            eventName = e[1];
            eventLocation = e[2];
            eventDate = Number(e[3]);
            eventPrice = ethers.formatEther(e[4]);
          } catch (eErr) {
            console.error(`Could not load event info for ticket #${ticketId}`, eErr);
          }

          myTickets.push({
            ticketId, eventId, eventName, eventLocation, eventDate, eventPrice, owner, checkedIn,
          });
        } catch (tErr) {
          console.error(`Error fetching ticket index #${i}`, tErr);
        }
      }

      setTicketsList(myTickets);
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  // Load once and listen for live Transfer events
  useEffect(() => {
    let contractInstance;

    async function init() {
      await loadTickets();
      if (isWalletDisconnected() || !window.ethereum) return;

      const accounts = await window.ethereum.request({ method: "eth_accounts" });
      const myAddr = accounts[0]?.toLowerCase();
      if (!myAddr) return;

      contractInstance = await getContract();
      if (contractInstance) {
        contractInstance.on("Transfer", (from, to) => {
          if (from.toLowerCase() === myAddr || to.toLowerCase() === myAddr) {
            loadTickets();
          }
        });
      }
    }

    init();

    return () => {
      contractInstance?.removeAllListeners("Transfer");
    };
  }, [loadTickets]);

  const transferTicket = async (ticketId) => {
    if (isWalletDisconnected()) {
      showToast("Please connect your wallet first", "error");
      return;
    }

    const toAddress = transferAddress[ticketId];
    if (!toAddress || !ethers.isAddress(toAddress)) {
      showToast("Enter a valid wallet address", "error");
      return;
    }

    try {
      setTransferringId(ticketId);
      const contract = await getContract();
      const accounts = await window.ethereum.request({ method: "eth_accounts" });
      const myAddress = accounts[0];

      const tx = await contract.transferFrom(myAddress, toAddress, ticketId);
      await tx.wait();

      showToast("Ticket transferred successfully!", "success");
      setTransferAddress((prev) => ({ ...prev, [ticketId]: "" }));
      loadTickets();
    } catch (err) {
      console.error(err);
      showToast(err?.reason || "Transfer failed or rejected", "error");
    } finally {
      setTransferringId(null);
    }
  };

  return (
    <div className="space-y-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Toast toast={toast} onClose={clearToast} />

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 text-xs font-semibold uppercase tracking-wider">
            <TicketIcon className="w-3.5 h-3.5" />
            <span>NFT Ticket Vault</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight">My Owned Tickets</h2>
        </div>
        {!needsConnect && (
          <button 
            onClick={() => loadTickets()}
            className="flex items-center space-x-1.5 text-xs text-slate-400 hover:text-violet-400 transition-colors bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-lg self-start md:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Vault</span>
          </button>
        )}
      </div>

      {needsConnect ? (
        <div className="text-center py-24 glass-card border-dashed max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 flex items-center justify-center mx-auto">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">Wallet Disconnected</h3>
            <p className="text-slate-400 text-sm">Please connect your wallet to view your ticket portfolio.</p>
          </div>
        </div>
      ) : (
        <>
          {errorMessage && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-300 p-4 rounded-xl text-sm">
              <p className="font-bold">Error loading tickets from network:</p>
              <p className="font-mono mt-1 text-xs break-all">{errorMessage}</p>
            </div>
          )}

          {loading ? (
            <div className="grid md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="glass-card p-6 h-96 animate-pulse space-y-4">
                  <div className="h-6 bg-slate-800 rounded-md w-1/2"></div>
                  <div className="space-y-3 pt-4">
                    <div className="h-4 bg-slate-800 rounded-md w-full"></div>
                    <div className="h-4 bg-slate-800 rounded-md w-3/4"></div>
                    <div className="h-10 bg-slate-800 rounded-md w-full mt-6"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : ticketsList.length === 0 ? (
            <div className="text-center py-20 glass-card border-dashed max-w-xl mx-auto space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 text-slate-500 flex items-center justify-center mx-auto">
                <TicketIcon className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">No Tickets Found</h3>
              <p className="text-slate-400 text-sm">You do not own any event NFT tickets yet. Head over to the Home marketplace to purchase some!</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-6">
              {ticketsList.map((ticket) => (
                <div key={ticket.ticketId} className="glass-card glass-card-hover p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <span className="text-[11px] font-mono text-violet-400 tracking-wider uppercase font-semibold">NFT #{ticket.ticketId}</span>
                        <h3 className="text-xl font-bold text-slate-100 tracking-tight leading-snug mt-0.5">
                          {ticket.eventName}
                        </h3>
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider shrink-0 ${
                        ticket.checkedIn 
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      }`}>
                        {ticket.checkedIn ? "Checked In" : "Valid Ticket"}
                      </span>
                    </div>

                    <div className="space-y-2.5 text-sm text-slate-300 mt-4">
                      {ticket.eventLocation && (
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-2.5 text-violet-400 shrink-0" /> 
                          <span className="truncate">{ticket.eventLocation}</span>
                        </div>
                      )}
                      {ticket.eventDate !== null && (
                        <div className="flex items-center">
                          <Calendar className="w-4 h-4 mr-2.5 text-violet-400 shrink-0" /> 
                          <span>{new Date(ticket.eventDate * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                        </div>
                      )}
                      {ticket.eventPrice !== null && (
                        <div className="flex items-center text-violet-300 font-semibold">
                          <Coins className="w-4 h-4 mr-2.5 text-violet-400 shrink-0" /> 
                          <span>{ticket.eventPrice} ETH</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-medium">Owner Wallet</span>
                      <span className="flex items-center font-mono text-violet-300 bg-violet-600/10 px-2.5 py-1 rounded-md border border-violet-600/20">
                        <UserCircle2 className="w-3.5 h-3.5 mr-1.5 text-violet-400" /> 
                        {truncateAddress(ticket.owner)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 pt-5 border-t border-slate-800/80 space-y-3">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Transfer Ownership
                      </label>
                      <input
                        type="text"
                        placeholder="0x... Recipient Address"
                        value={transferAddress[ticket.ticketId] || ""}
                        onChange={(e) =>
                          setTransferAddress((prev) => ({ ...prev, [ticket.ticketId]: e.target.value }))
                        }
                        className="w-full bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/50 transition-all text-xs text-slate-200 placeholder:text-slate-600 font-mono"
                      />
                    </div>
                    <button
                      onClick={() => transferTicket(ticket.ticketId)}
                      disabled={transferringId === ticket.ticketId}
                      className="w-full bg-slate-800 hover:bg-violet-600 hover:text-white disabled:bg-slate-950 disabled:text-slate-600 disabled:border-slate-800 disabled:border text-slate-200 transition-all py-2.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{transferringId === ticket.ticketId ? "Transferring NFT..." : "Transfer Ticket"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Tickets;