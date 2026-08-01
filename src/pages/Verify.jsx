import { useState, useEffect } from "react";
import { getContract } from "../contract/contract";
import Toast from "../components/Toast";
import { useToast } from "../hooks/useToast";
import { ShieldCheck, Ticket as TicketIcon, CheckCircle2, XCircle, UserCheck, QrCode, Lock, Star } from "lucide-react";

function Verify() {
  const [walletAddress, setWalletAddress] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [ticketId, setTicketId] = useState("");
  const [result, setResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  // Analytics states
  const [checkInEventId, setCheckInEventId] = useState("");
  const [checkedInCount, setCheckedInCount] = useState(null);
  const [ticketsSold, setTicketsSold] = useState(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkInQuery, setCheckInQuery] = useState(false);
  const [userEvents, setUserEvents] = useState([]);

  const { toast, showToast, clearToast } = useToast();

  // Move fetchUserEvents BEFORE it's used
  async function fetchUserEvents(contract, signerAddr) {
    try {
      let count = 0;
      try {
        count = Number(await contract.totalEvents());
      } catch (error) {
        console.error("Total events fetch error:", error);
        count = 0;
      }

      if (count === 0) {
        setUserEvents([]);
        return;
      }

      const eventPromises = [];
      for (let i = 1; i <= count; i++) {
        eventPromises.push(
          contract["getEvent(uint256)"](i)
            .then(async (result) => {
              if (!result) return null;
              
              const eventData = {
                id: Number(result[0]),
                name: result[1] || "",
                host: result[8] || "",
                active: result[9] || false,
              };

              // Check if user is host or event organizer
              const isHost = eventData.host?.toLowerCase() === signerAddr?.toLowerCase();
              let isEventOrg = false;
              
              try {
                if (contract.isEventOrganizer) {
                  isEventOrg = await contract.isEventOrganizer(eventData.id, signerAddr);
                }
              } catch (error) {
                console.error("Event organizer check error:", error);
                isEventOrg = false;
              }

              if (isHost || isEventOrg) {
                return eventData;
              }
              return null;
            })
            .catch((error) => {
              console.error(`Event ${i} fetch error:`, error);
              return null;
            })
        );
      }

      const events = (await Promise.all(eventPromises)).filter(Boolean);
      setUserEvents(events);

    } catch (error) {
      console.error("Error fetching user events:", error);
      setUserEvents([]);
    }
  }

  useEffect(() => {
    async function checkWalletConnection() {
      try {
        setCheckingAuth(true);

        if (localStorage.getItem("walletDisconnected") === "true") {
          setWalletAddress("");
          setCheckingAuth(false);
          return;
        }

        const contract = await getContract();
        if (!contract) return;

        let signerAddress = "";
        if (contract.runner && typeof contract.runner.getAddress === "function") {
          signerAddress = await contract.runner.getAddress();
        } else if (window.ethereum) {
          const accounts = await window.ethereum.request({ method: "eth_accounts" });
          if (accounts && accounts.length > 0) signerAddress = accounts[0];
        }

        if (!signerAddress) {
          setWalletAddress("");
          return;
        }

        setWalletAddress(signerAddress);
        await fetchUserEvents(contract, signerAddress);

      } catch (error) {
        console.error("Failed to check wallet connection:", error);
      } finally {
        setCheckingAuth(false);
      }
    }

    checkWalletConnection();
  }, []);

  async function verifyTicket() {
    if (!ticketId) return showToast("Please enter a Ticket ID", "error");
    try {
      setVerifying(true);
      setResult(null);
      const contract = await getContract();
      if (!contract) return;

      const valid = await contract.verifyTicket(Number(ticketId));
      setResult({
        type: valid ? "valid" : "invalid",
        message: valid ? "Ticket is VALID and active" : "Ticket is INVALID or expired"
      });
    } catch (error) {
      console.error("Verify error:", error);
      setResult({ type: "invalid", message: "Verification failed on-chain" });
    } finally {
      setVerifying(false);
    }
  }

  async function checkIn() {
    if (!ticketId) return showToast("Please enter a Ticket ID", "error");
    try {
      setCheckingIn(true);
      const contract = await getContract();
      if (!contract) return;

      const tx = await contract.checkIn(Number(ticketId));
      await tx.wait();

      showToast("Ticket checked in successfully!", "success");
      setResult({ type: "checkedIn", message: "Ticket Successfully Checked In" });
    } catch (error) {
      console.error("Check-in error:", error);
      showToast(error?.reason || "Check-in failed. Ensure you are authorized.", "error");
    } finally {
      setCheckingIn(false);
    }
  }

  async function queryCheckIns() {
    if (!checkInEventId) return showToast("Please enter an Event ID", "error");
    
    // Check if user is authorized for this event
    const isAuthorizedEvent = userEvents.some(e => e.id === Number(checkInEventId));
    if (!isAuthorizedEvent) {
      showToast("You are not authorized to view this event", "error");
      return;
    }

    try {
      setCheckInQuery(true);
      setIsAuthorized(false);
      const contract = await getContract();
      if (!contract) return;
      
      let sold = null, checkedIn = null;

      try {
        const eventData = await contract.getEvent(Number(checkInEventId));
        if (eventData) {
          sold = eventData.ticketsSold ?? eventData[6];
          checkedIn = eventData.ticketsCheckedIn ?? eventData[7];
        }
      } catch (error) {
        console.error("Event data fetch error:", error);
        // Fallback to direct mapping reads
        try {
          sold = await contract.events(Number(checkInEventId)).then(e => e.ticketsSold);
        } catch (error) {
          console.error("Tickets sold fetch error:", error);
        }
        try {
          checkedIn = await contract.events(Number(checkInEventId)).then(e => e.ticketsCheckedIn);
        } catch (error) {
          console.error("Checked in fetch error:", error);
        }
      }

      setTicketsSold(sold !== null && sold !== undefined ? sold.toString() : "0");
      setCheckedInCount(checkedIn !== null && checkedIn !== undefined ? checkedIn.toString() : "0");
      setIsAuthorized(true);
      
    } catch (error) {
      console.error("Query check-ins error:", error);
      showToast("Failed to fetch check-in stats", "error");
    } finally {
      setCheckInQuery(false);
    }
  }

  if (checkingAuth) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center text-slate-400">
        <p>Verifying wallet connection...</p>
      </div>
    );
  }

  if (!walletAddress) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white">Wallet Not Connected</h2>
        <p className="text-sm text-slate-400">
          Please connect your wallet to access the Gatekeeper Portal and manage your events.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Toast toast={toast} onClose={clearToast} />

      <div className="glass-card p-8 space-y-6">
        <div className="border-b border-slate-800/80 pb-6 space-y-1">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Gatekeeper Portal</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight">Verify & Check-In</h2>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Ticket Identification Number</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <TicketIcon className="w-4 h-4" />
              </span>
              <input
                type="number" placeholder="Enter Ticket ID (e.g. 1)" value={ticketId} onChange={(e) => setTicketId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 pl-10 pr-3.5 py-3 rounded-xl outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/50 text-sm text-slate-200 font-mono transition-all"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
  <button onClick={verifyTicket} disabled={verifying} className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-slate-950 disabled:text-slate-600 py-3 rounded-xl font-bold text-white text-sm transition-all shadow-lg flex items-center justify-center space-x-2">
    <QrCode className="w-4 h-4" />
    <span>{verifying ? "Verifying..." : "Verify Status"}</span>
  </button>

  {/* Only show Check-In button if user is authorized (host, organizer, or admin) */}
  {userEvents.length > 0 && (
    <button onClick={checkIn} disabled={checkingIn} className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-950 disabled:text-slate-600 py-3 rounded-xl font-bold text-slate-950 text-sm transition-all flex items-center justify-center space-x-2">
      <UserCheck className="w-4 h-4" />
      <span>{checkingIn ? "Checking In..." : "Check In Ticket"}</span>
    </button>
  )}

  {/* Show message for non-authorized users */}
  {userEvents.length === 0 && (
    <div className="w-full bg-slate-950/60 border border-slate-800 rounded-xl py-3 px-4 flex items-center justify-center space-x-2">
      <Lock className="w-4 h-4 text-slate-500" />
      <span className="text-xs text-slate-400">Connect as host or organizer to check-in</span>
    </div>
  )}
</div>
        </div>

        {result && (
          <div className={`p-4 rounded-xl border flex items-center space-x-3 transition-all ${
            result.type === "valid" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : 
            result.type === "checkedIn" ? "bg-amber-500/10 border-amber-500/30 text-amber-300" : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}>
            {result.type === "valid" ? <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-400" /> : 
             result.type === "checkedIn" ? <UserCheck className="w-6 h-6 shrink-0 text-amber-400" /> : <XCircle className="w-6 h-6 shrink-0 text-rose-400" />}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">Verification Result</p>
              <p className="text-sm font-bold mt-0.5">{result.message}</p>
            </div>
          </div>
        )}
      </div>

      <div className="glass-card p-8 space-y-6">
        <div className="flex items-center space-x-2.5 justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Event Analytics</h3>
              <p className="text-xs text-slate-400">Monitor total tickets sold and verified entries for your events.</p>
            </div>
          </div>
          {isAuthorized && (
            <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <Star className="w-3.5 h-3.5 fill-emerald-400" />
              <span>Authorized</span>
            </div>
          )}
        </div>

        {/* Show user's authorized events */}
        {userEvents.length > 0 && (
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <p className="text-xs text-slate-400 mb-2">Your Authorized Events:</p>
            <div className="flex flex-wrap gap-2">
              {userEvents.map((event) => (
                <span key={event.id} className="px-3 py-1.5 rounded-lg bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-mono">
                  #{event.id} - {event.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Event ID to Audit</label>
            <input 
              type="number" placeholder="e.g. 1" value={checkInEventId} onChange={(e) => setCheckInEventId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl outline-none focus:border-emerald-500/50 text-sm text-slate-200 font-mono transition-all" 
            />
          </div>
          <button onClick={queryCheckIns} disabled={checkInQuery || !checkInEventId} className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-950 disabled:text-slate-600 py-2.5 rounded-xl font-bold text-slate-950 text-sm transition-all">
            {checkInQuery ? "Fetching..." : "Check Attendance"}
          </button>
        </div>

        {checkedInCount !== null && ticketsSold !== null && isAuthorized && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
              <span className="text-sm text-slate-300">Total Tickets Sold:</span>
              <span className="text-lg font-mono font-bold text-violet-400">{ticketsSold} Tickets</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
              <span className="text-sm text-slate-300">Checked-In Attendees:</span>
              <span className="text-lg font-mono font-bold text-emerald-400">{checkedInCount} Tickets</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Verify;