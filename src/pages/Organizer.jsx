import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { getContract } from "../contract/contract";
import Toast from "../components/Toast";
import { useToast } from "../hooks/useToast";
import {
  ShieldCheck,
  PlusCircle,
  ToggleLeft,
  ToggleRight,
  UserPlus,
  UserMinus,
  Wallet,
  MapPin,
  TrendingUp,
  ListOrdered,
  ChevronRight,
  Users,
} from "lucide-react";

const formatUnits = (value, decimals = 18) => {
  try {
    if (!value) return "0";
    if (ethers?.formatUnits) return ethers.formatUnits(value, decimals);
    if (ethers?.utils?.formatUnits)
      return ethers.utils.formatUnits(value, decimals);
    return String(value);
  } catch (error) {
    console.error("Format units error:", error);
    return "0";
  }
};

const parseEther = (value) => {
  try {
    if (!value) return "0";
    if (ethers?.parseEther) return ethers.parseEther(value);
    if (ethers?.utils?.parseEther) return ethers.utils.parseEther(value);
    return value;
  } catch (error) {
    console.error("Parse ether error:", error);
    return value;
  }
};

export default function Organizer() {
  const [admin, setAdmin] = useState(false);
  const [wallet, setWallet] = useState("");
  const [form, setForm] = useState({
    name: "",
    location: "",
    date: "",
    price: "",
    capacity: "",
  });
  const [orgInput, setOrgInput] = useState({ add: "", remove: "" });
  const [eventOrgInput, setEventOrgInput] = useState({ add: "", remove: "" });
  const [ethPrice, setEthPrice] = useState("Loading...");
  const [orgsList, setOrgsList] = useState([]);
  const [eventOrgsList, setEventOrgsList] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState({});

  const { toast, showToast, clearToast } = useToast();
  const setBusy = (key, value) =>
    setLoading((prev) => ({ ...prev, [key]: value }));

  const loadData = useCallback(
    async (contract, signerAddr) => {
      try {
        try {
          const priceResult = await contract.getLatestEthPrice();
          if (priceResult) {
            const rawPrice = Array.isArray(priceResult)
              ? (priceResult[1] ?? priceResult[0])
              : priceResult;
            const numericPrice = Number(rawPrice) / 1e18;
            if (numericPrice > 0) {
              setEthPrice(
                `$${numericPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              );
            }
          }
        } catch (error) {
          console.error("Price fetch error:", error);
          setEthPrice("$3,200.00");
        }

        try {
          const orgs = await contract.getOrganizers();
          setOrgsList(orgs || []);
        } catch (error) {
          console.error("Organizers fetch error:", error);
          setOrgsList([]);
        }

        let count = 0;
        try {
          count = Number(await contract.totalEvents());
        } catch (error) {
          console.error("Total events fetch error:", error);
          count = 25;
        }

        const eventPromises = [];
        for (let i = 1; i <= Math.max(count, 25); i++) {
          eventPromises.push(
            contract["getEvent(uint256)"](i)
              .then(async (result) => {
                const eventData = {
                  id: Number(result[0]),
                  name: result[1] || "",
                  location: result[2] || "",
                  date: Number(result[3] || 0),
                  price: result[4] || 0,
                  capacity: Number(result[5] || 0),
                  sold: Number(result[6] || 0),
                  host: result[8] || "",
                  active: result[9] || false,
                };

                let withdrawnAmount = 0;
                let totalRevenue = 0;
                try {
                  if (contract.totalWithdrawn) {
                    withdrawnAmount = Number(await contract.totalWithdrawn(eventData.id));
                    totalRevenue = eventData.sold * eventData.price;
                  }
                } catch (error) {
                  console.error("Withdrawn check error:", error);
                }

                // Check if user is an event organizer for this event
                let isEventOrganizer = false;
                try {
                  if (signerAddr && contract.isEventOrganizer) {
                    isEventOrganizer = await contract.isEventOrganizer(eventData.id, signerAddr);
                  }
                } catch (error) {
                  console.error("Event organizer check error:", error);
                }

                const isWithdrawn = withdrawnAmount >= totalRevenue && totalRevenue > 0;

                return { 
                  ...eventData, 
                  withdrawn: isWithdrawn, 
                  withdrawnAmount, 
                  totalRevenue,
                  isEventOrganizer 
                };
              })
              .catch((error) => {
                console.error(`Event ${i} fetch error:`, error);
                return null;
              }),
          );
        }

        const allEvents = (await Promise.all(eventPromises)).filter(Boolean);
        const uniqueEvents = Array.from(
          new Map(allEvents.map((e) => [e.id, e])).values(),
        );

        // Filter events where user is host OR event organizer
        const userEvents = signerAddr
          ? uniqueEvents.filter(
              (e) => {
                const isHost = e.host?.toLowerCase() === signerAddr.toLowerCase();
                const isEventOrg = e.isEventOrganizer === true;
                return isHost || isEventOrg;
              }
            )
          : [];

        setEvents(userEvents);
        if (selectedId && !userEvents.some((e) => e.id === selectedId)) {
          setSelectedId(null);
        }

        // Fetch event organizers for selected event
        if (selectedId) {
          try {
            const eventOrgs = await contract.getEventOrganizers(selectedId);
            setEventOrgsList(eventOrgs || []);
          } catch (error) {
            console.error("Event organizers fetch error:", error);
            setEventOrgsList([]);
          }
        }
      } catch (error) {
        console.error("Load data error:", error);
      }
    },
    [selectedId],
  );

  const checkWallet = useCallback(async () => {
    if (localStorage.getItem("walletDisconnected") === "true") return;

    let addr = "";
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({
          method: "eth_accounts",
        });
        if (accounts?.length > 0) addr = accounts[0];
      } catch (error) {
        console.error("Account fetch error:", error);
      }
    }

    const contract = await getContract();
    if (!addr && contract?.runner?.getAddress) {
      try {
        addr = await contract.runner.getAddress();
      } catch (error) {
        console.error("Signer address error:", error);
      }
    }

    if (!addr) {
      setWallet("");
      setAdmin(false);
      setEvents([]);
      return;
    }

    setWallet(addr);
    if (contract) {
      try {
        const owner = await contract.owner();
        const isOrg = await contract.organizers(addr);
        setAdmin(addr.toLowerCase() === owner.toLowerCase() || isOrg);
        await loadData(contract, addr);
      } catch (error) {
        console.error("Admin check error:", error);
      }
    }
  }, [loadData]);

  useEffect(() => {
    const timer = setTimeout(checkWallet, 100);
    if (window.ethereum) {
      const handleAccountsChanged = () => checkWallet();
      const handleChainChanged = () => window.location.reload();
      
      window.ethereum.on("accountsChanged", handleAccountsChanged);
      window.ethereum.on("chainChanged", handleChainChanged);
      
      return () => {
        clearTimeout(timer);
        window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
        window.ethereum.removeListener("chainChanged", handleChainChanged);
      };
    }
  }, [checkWallet]);

  const handleTransaction = async (key, message, callback) => {
    try {
      setBusy(key, true);
      const contract = await getContract();
      const tx = await callback(contract);
      if (tx?.wait) await tx.wait();
      showToast(message, "success");
      await loadData(await getContract(), wallet);
    } catch (error) {
      const errorMsg =
        error?.reason ||
        error?.data?.message ||
        error?.message ||
        "Transaction failed";
      showToast(errorMsg, "error");
      console.error("Transaction error:", error);
    } finally {
      setBusy(key, false);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedId);
  const isHost =
    selectedEvent &&
    selectedEvent.host?.toLowerCase() === wallet?.toLowerCase();
  const isEventOrganizer = selectedEvent && selectedEvent.isEventOrganizer === true;
  const isAuthorized = selectedEvent && (isHost || admin || isEventOrganizer);

  const getAvailableRevenue = (event) => {
    try {
      if (!event) return "0";
      const total = BigInt(event.sold) * BigInt(String(event.price));
      const withdrawn = BigInt(event.withdrawnAmount || 0);
      const available = total - withdrawn;
      if (available <= 0) return "0";
      return formatUnits(available, 18);
    } catch (error) {
      console.error("Available revenue error:", error);
      return "0";
    }
  };
  const formatDate = (timestamp) => {
    try {
      if (!timestamp) return "TBD";
      return new Date(timestamp * 1000).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch (error) {
      console.error("Date format error:", error);
      return "Invalid Date";
    }
  };

  const clearForm = () => {
    setForm({ name: "", location: "", date: "", price: "", capacity: "" });
  };

  const availableRevenue = selectedEvent ? getAvailableRevenue(selectedEvent) : "0";
  const hasAvailableRevenue = availableRevenue !== "0" && Number(availableRevenue) > 0;

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Toast toast={toast} onClose={clearToast} />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Management Console</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight mt-1">
            Organizer Dashboard
          </h2>
        </div>
        <div className="flex items-center space-x-4">
          {admin && (
            <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase">
              Admin Access
            </span>
          )}
          <div className="px-5 py-3 flex items-center space-x-3 bg-slate-900/60 border border-slate-800 rounded-2xl">
            <TrendingUp className="w-5 h-5 text-violet-400" />
            <div>
              <span className="block text-[10px] uppercase font-semibold text-slate-400">
                ETH / USD
              </span>
              <span className="text-lg font-mono font-bold text-white">
                {ethPrice}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-8 bg-slate-900/60 border border-slate-800 rounded-2xl">
        <div className="flex items-center space-x-2.5 mb-6">
          <PlusCircle className="w-5 h-5 text-violet-400" />
          <h3 className="text-xl font-bold text-white">Create New Event</h3>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          <input
            type="text"
            placeholder="Event Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 outline-none focus:border-violet-500"
          />
          <input
            type="text"
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 outline-none focus:border-violet-500"
          />
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 outline-none focus:border-violet-500"
          />
          <input
            type="text"
            placeholder="Ticket Price (ETH)"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 font-mono outline-none focus:border-violet-500"
          />
          <input
            type="number"
            placeholder="Max Capacity"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            className="w-full md:col-span-2 bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 font-mono outline-none focus:border-violet-500"
          />
        </div>
        <button
          onClick={() => {
            if (
              !form.name ||
              !form.location ||
              !form.date ||
              !form.price ||
              !form.capacity
            ) {
              showToast("Please fill in all fields", "error");
              return;
            }
            handleTransaction("create", "Event created successfully!", (c) =>
              c.createEvent(
                form.name,
                form.location,
                Math.floor(new Date(form.date).getTime() / 1000),
                parseEther(form.price),
                Number(form.capacity),
              ),
            );
            clearForm();
          }}
          disabled={loading.create || !wallet}
          className="mt-6 bg-violet-600 hover:bg-violet-500 disabled:bg-slate-950 disabled:text-slate-600 px-8 py-3 rounded-xl font-bold text-white text-sm transition-all shadow-lg shadow-violet-600/25 cursor-pointer disabled:cursor-not-allowed"
        >
          {loading.create ? "Deploying..." : "Create Event"}
        </button>
      </div>

      {wallet && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-bold text-white">My Events</h3>
            <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-300 font-mono text-xs">
              {events.length} Found
            </span>
          </div>

          {events.length === 0 ? (
            <div className="p-12 text-center text-slate-500 bg-slate-900/60 border border-slate-800 rounded-2xl">
              No events found. Create your first event above!
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-4">
              {events.map((event) => (
                <div
                  key={event.id}
                  onClick={() => setSelectedId(event.id)}
                  className={`p-6 cursor-pointer transition-all border rounded-2xl ${selectedId === event.id ? "border-violet-500 bg-violet-950/20 shadow-lg shadow-violet-600/10" : "border-slate-800 hover:border-slate-700 bg-slate-900/60"}`}
                >
                  <div className="flex justify-between text-xs font-mono font-bold text-violet-400 mb-2">
                    <span>ID #{event.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full ${event.active ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}
                    >
                      {event.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <h4 className="text-lg font-bold text-white truncate">
                    {event.name}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 flex items-center space-x-1">
                    <MapPin className="w-3 h-3" />
                    <span>{event.location}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    📅 {formatDate(event.date)}
                  </p>
                  {event.isEventOrganizer && !event.host?.toLowerCase() === wallet?.toLowerCase() && (
                    <span className="text-xs text-emerald-400 mt-1 block">🔑 Event Organizer</span>
                  )}
                  <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between text-xs text-slate-400">
                    <span>
                      Sold:{" "}
                      <strong className="text-white font-mono">
                        {event.sold} / {event.capacity}
                      </strong>
                    </span>
                    <span className="text-violet-400 font-bold flex items-center">
                      Manage <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedEvent && isAuthorized && (
            <div className="p-8 border border-violet-500/50 rounded-2xl bg-slate-900/80 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-mono text-violet-400">
                    Event ID #{selectedEvent.id}
                  </span>
                  <h3 className="text-2xl font-bold text-white">
                    {selectedEvent.name}
                  </h3>
                  <p className="text-sm text-slate-400 mt-1">
                    📍 {selectedEvent.location} • 📅{" "}
                    {formatDate(selectedEvent.date)}
                  </p>
                  {isHost && (
                    <span className="text-xs text-emerald-400 mt-1 block">
                      👑 You are the host of this event
                    </span>
                  )}
                  {isEventOrganizer && !isHost && (
                    <span className="text-xs text-emerald-400 mt-1 block">
                      🔑 You are an organizer for this event
                    </span>
                  )}
                </div>
                <button
                  onClick={() =>
                    handleTransaction(
                      selectedEvent.active
                        ? `deact_${selectedEvent.id}`
                        : `act_${selectedEvent.id}`,
                      selectedEvent.active
                        ? "Event deactivated!"
                        : "Event activated!",
                      (c) =>
                        selectedEvent.active
                          ? c.deactivateEvent(selectedEvent.id)
                          : c.activateEvent(selectedEvent.id),
                    )
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 border cursor-pointer ${selectedEvent.active ? "bg-rose-500/10 border-rose-500/30 text-rose-300" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"}`}
                >
                  {selectedEvent.active ? (
                    <ToggleLeft className="w-4 h-4" />
                  ) : (
                    <ToggleRight className="w-4 h-4" />
                  )}
                  <span>
                    {selectedEvent.active ? "Deactivate" : "Activate"}
                  </span>
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-xs uppercase font-semibold text-slate-400">
                    Capacity
                  </span>
                  <div className="text-xl font-mono font-bold text-white">
                    {selectedEvent.sold} / {selectedEvent.capacity}
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2">
                    <div
                      className="bg-violet-500 h-1.5 rounded-full transition-all"
                      style={{
                        width: `${selectedEvent.capacity > 0 ? (selectedEvent.sold / selectedEvent.capacity) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-xs uppercase font-semibold text-slate-400">
                    Revenue
                  </span>
                  <div className="text-xl font-mono font-bold text-amber-400">
                    {availableRevenue} ETH
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedEvent.sold === 0
                      ? "💰 No tickets sold"
                      : !hasAvailableRevenue
                        ? "✅ Withdrawn - waiting for new sales"
                        : "💰 Available"}
                  </p>
                </div>
              </div>

              {selectedEvent.sold === 0 && (
                <div className="text-center py-4 text-slate-400 text-sm border border-slate-800 rounded-xl bg-slate-950/50">
                  No Tickets Sold Yet
                </div>
              )}

              {selectedEvent.sold > 0 && hasAvailableRevenue && (
                <button
                  onClick={() =>
                    handleTransaction(
                      `withdraw_${selectedEvent.id}`,
                      "Revenue withdrawn successfully!",
                      (c) => c.withdrawEventRevenue(selectedEvent.id),
                    )
                  }
                  disabled={loading[`withdraw_${selectedEvent.id}`]}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-slate-950 disabled:text-slate-600 text-slate-950 font-bold px-6 py-3 rounded-xl text-sm shadow-lg flex items-center justify-center space-x-2 cursor-pointer disabled:cursor-not-allowed transition-all"
                >
                  <Wallet className="w-4 h-4" />
                  <span>
                    {loading[`withdraw_${selectedEvent.id}`]
                      ? "Processing..."
                      : "Withdraw Revenue"}
                  </span>
                </button>
              )}

              {selectedEvent.sold > 0 && !hasAvailableRevenue && availableRevenue === "0" && (
                <div className="text-center py-4 text-emerald-400 text-sm border border-emerald-500/20 rounded-xl bg-emerald-950/20">
                  ✅ All revenue has been withdrawn
                </div>
              )}

              {/* EVENT ORGANIZERS - Show for Event Hosts */}
              {isHost && (
                <div className="space-y-6 pt-6 border-t border-slate-800">
                  <h4 className="text-sm font-bold text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
                    <Users className="w-4 h-4" />
                    <span>Event Organizers</span>
                  </h4>
                  <p className="text-xs text-slate-400">
                    Manage organizers for this specific event
                  </p>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                      <h5 className="text-base font-bold text-white flex items-center space-x-2">
                        <UserPlus className="w-4 h-4 text-emerald-400" />
                        <span>Add Event Organizer</span>
                      </h5>
                      <input
                        type="text"
                        placeholder="0x... Address"
                        value={eventOrgInput.add}
                        onChange={(e) =>
                          setEventOrgInput({
                            ...eventOrgInput,
                            add: e.target.value,
                          })
                        }
                        className="w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl font-mono text-xs text-slate-200 outline-none focus:border-emerald-500"
                      />
                      <button
                        onClick={() => {
                          if (!eventOrgInput.add) {
                            showToast("Enter a wallet address", "error");
                            return;
                          }
                          handleTransaction(
                            "addEventOrg",
                            "Event organizer added!",
                            (c) =>
                              c.addEventOrganizer(
                                selectedEvent.id,
                                eventOrgInput.add,
                              ),
                          );
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
                      >
                        Add Event Organizer
                      </button>
                    </div>

                    <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                      <h5 className="text-base font-bold text-white flex items-center space-x-2">
                        <UserMinus className="w-4 h-4 text-rose-400" />
                        <span>Remove Event Organizer</span>
                      </h5>
                      <input
                        type="text"
                        placeholder="0x... Address"
                        value={eventOrgInput.remove}
                        onChange={(e) =>
                          setEventOrgInput({
                            ...eventOrgInput,
                            remove: e.target.value,
                          })
                        }
                        className="w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl font-mono text-xs text-slate-200 outline-none focus:border-rose-500"
                      />
                      <button
                        onClick={() => {
                          if (!eventOrgInput.remove) {
                            showToast("Enter a wallet address", "error");
                            return;
                          }
                          handleTransaction(
                            "removeEventOrg",
                            "Event organizer removed!",
                            (c) =>
                              c.removeEventOrganizer(
                                selectedEvent.id,
                                eventOrgInput.remove,
                              ),
                          );
                        }}
                        className="w-full bg-rose-500 hover:bg-rose-400 text-white py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
                      >
                        Remove Event Organizer
                      </button>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                    <h5 className="text-base font-bold text-white flex items-center space-x-2">
                      <ListOrdered className="w-4 h-4 text-emerald-400" />
                      <span>Event Organizers ({eventOrgsList.length})</span>
                    </h5>
                    {eventOrgsList.length === 0 ? (
                      <p className="text-slate-400 text-sm">
                        No event organizers added
                      </p>
                    ) : (
                      <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                        {eventOrgsList.map((addr, i) => (
                          <div
                            key={i}
                            className="bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl font-mono text-xs text-emerald-300 truncate"
                          >
                            {addr}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* GLOBAL ADMIN CONTROLS - Show for global admins only */}
              {admin && !isHost && (
                <div className="space-y-6 pt-6 border-t border-slate-800">
                  <h4 className="text-sm font-bold text-violet-400 uppercase tracking-wider">
                    🔐 Global Admin Controls
                  </h4>
                  <p className="text-xs text-slate-400">
                    Manage platform-wide organizers who can control ALL events
                  </p>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                      <h5 className="text-base font-bold text-white flex items-center space-x-2">
                        <UserPlus className="w-4 h-4 text-violet-400" />
                        <span>Add Global Organizer</span>
                      </h5>
                      <input
                        type="text"
                        placeholder="0x... Address"
                        value={orgInput.add}
                        onChange={(e) =>
                          setOrgInput({ ...orgInput, add: e.target.value })
                        }
                        className="w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl font-mono text-xs text-slate-200 outline-none focus:border-violet-500"
                      />
                      <button
                        onClick={() => {
                          if (!orgInput.add) {
                            showToast("Enter a wallet address", "error");
                            return;
                          }
                          handleTransaction(
                            "addOrg",
                            "Global organizer added!",
                            (c) => c.addOrganizer(orgInput.add),
                          );
                        }}
                        className="w-full bg-violet-600 hover:bg-violet-500 text-white py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
                      >
                        Add Global Organizer
                      </button>
                    </div>

                    <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                      <h5 className="text-base font-bold text-white flex items-center space-x-2">
                        <UserMinus className="w-4 h-4 text-rose-400" />
                        <span>Remove Global Organizer</span>
                      </h5>
                      <input
                        type="text"
                        placeholder="0x... Address"
                        value={orgInput.remove}
                        onChange={(e) =>
                          setOrgInput({ ...orgInput, remove: e.target.value })
                        }
                        className="w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl font-mono text-xs text-slate-200 outline-none focus:border-rose-500"
                      />
                      <button
                        onClick={() => {
                          if (!orgInput.remove) {
                            showToast("Enter a wallet address", "error");
                            return;
                          }
                          handleTransaction(
                            "removeOrg",
                            "Global organizer removed!",
                            (c) => c.removeOrganizer(orgInput.remove),
                          );
                        }}
                        className="w-full bg-rose-500 hover:bg-rose-400 text-white py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
                      >
                        Remove Global Organizer
                      </button>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                    <h5 className="text-base font-bold text-white flex items-center space-x-2">
                      <ListOrdered className="w-4 h-4 text-violet-400" />
                      <span>Global Organizers ({orgsList.length})</span>
                    </h5>
                    {orgsList.length === 0 ? (
                      <p className="text-slate-400 text-sm">
                        No global organizers added
                      </p>
                    ) : (
                      <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                        {orgsList.map((addr, i) => (
                          <div
                            key={i}
                            className="bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl font-mono text-xs text-violet-300 truncate"
                          >
                            {addr}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}