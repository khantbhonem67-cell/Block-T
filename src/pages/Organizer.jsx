import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { getContract } from "../contract/contract";
import Toast from "../components/Toast";
import { useToast } from "../hooks/useToast";
import {
  ShieldCheck, PlusCircle, ToggleLeft, ToggleRight,
  UserPlus, UserMinus, Wallet, MapPin, TrendingUp,
  ListOrdered, ChevronRight, Users,
} from "lucide-react";

// Shared Add/Remove/List panel — used for both event-level and global organizers
function OrganizerManager({ title, addValue, removeValue, onAddChange, onRemoveChange, onAdd, onRemove, list, colorClass, listColorClass, btnClass, focusClass }) {
  return (
    <div className="space-y-6">
      <h4 className={`text-sm font-bold uppercase tracking-wider flex items-center space-x-2 ${colorClass}`}>
        <Users className="w-4 h-4" />
        <span>{title}</span>
      </h4>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
          <h5 className="text-base font-bold text-white flex items-center space-x-2">
            <UserPlus className={`w-4 h-4 ${colorClass}`} />
            <span>Add</span>
          </h5>
          <input
            type="text" placeholder="0x... Address" value={addValue}
            onChange={(e) => onAddChange(e.target.value)}
            className={`w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl font-mono text-xs text-slate-200 outline-none ${focusClass}`}
          />
          <button onClick={onAdd} className={`w-full ${btnClass} text-white py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer`}>
            Add
          </button>
        </div>

        <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
          <h5 className="text-base font-bold text-white flex items-center space-x-2">
            <UserMinus className="w-4 h-4 text-rose-400" />
            <span>Remove</span>
          </h5>
          <input
            type="text" placeholder="0x... Address" value={removeValue}
            onChange={(e) => onRemoveChange(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl font-mono text-xs text-slate-200 outline-none focus:border-rose-500"
          />
          <button onClick={onRemove} className="w-full bg-rose-500 hover:bg-rose-400 text-white py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer">
            Remove
          </button>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
        <h5 className="text-base font-bold text-white flex items-center space-x-2">
          <ListOrdered className={`w-4 h-4 ${colorClass}`} />
          <span>{title} ({list.length})</span>
        </h5>
        {list.length === 0 ? (
          <p className="text-slate-400 text-sm">None added yet</p>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
            {list.map((addr, i) => (
              <div key={i} className={`bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl font-mono text-xs truncate ${listColorClass}`}>
                {addr}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Organizer() {
  const [admin, setAdmin] = useState(false);
  const [wallet, setWallet] = useState("");
  const [form, setForm] = useState({ name: "", location: "", date: "", price: "", capacity: "" });
  const [orgInput, setOrgInput] = useState({ add: "", remove: "" });
  const [eventOrgInput, setEventOrgInput] = useState({ add: "", remove: "" });
  const [ethPrice, setEthPrice] = useState("Loading...");
  const [orgsList, setOrgsList] = useState([]);
  const [eventOrgsList, setEventOrgsList] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState({});

  const { toast, showToast, clearToast } = useToast();
  const setBusy = (key, value) => setLoading((prev) => ({ ...prev, [key]: value }));

  const loadData = useCallback(async (contract, signerAddr) => {
    try {
      const price = await contract.getLatestEthPrice().catch(() => null);
      if (price) {
        setEthPrice(`$${Number(ethers.formatUnits(price, 18)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
      }

      const orgs = await contract.getOrganizers().catch(() => []);
      setOrgsList(orgs);

      const count = Number(await contract.totalEvents().catch(() => 0));

      const eventPromises = [];
      for (let i = 1; i <= count; i++) {
        eventPromises.push(
          (async () => {
            try {
              const r = await contract["getEvent(uint256)"](i);
              const id = Number(r[0]);
              const host = r[8];
              const isEventOrganizer = signerAddr
                ? await contract.isEventOrganizer(id, signerAddr).catch(() => false)
                : false;
              const available = await contract.getAvailableRevenue(id).catch(() => BigInt(0));

              return {
                id, name: r[1], location: r[2], date: Number(r[3]),
                price: r[4], capacity: Number(r[5]), sold: Number(r[6]),
                host, active: r[9], isEventOrganizer, available,
              };
            } catch (err) {
              console.error(`Event ${i} fetch error:`, err);
              return null;
            }
          })()
        );
      }

      const allEvents = (await Promise.all(eventPromises)).filter(Boolean);

      const userEvents = signerAddr
        ? allEvents.filter((e) => e.host.toLowerCase() === signerAddr.toLowerCase() || e.isEventOrganizer)
        : [];

      setEvents(userEvents);
      if (selectedId && !userEvents.some((e) => e.id === selectedId)) setSelectedId(null);

      if (selectedId) {
        const eventOrgs = await contract.getEventOrganizers(selectedId).catch(() => []);
        setEventOrgsList(eventOrgs);
      }
    } catch (error) {
      console.error("Load data error:", error);
    }
  }, [selectedId]);

  const checkWallet = useCallback(async () => {
    if (localStorage.getItem("walletDisconnected") === "true") return;

    const accounts = window.ethereum
      ? await window.ethereum.request({ method: "eth_accounts" }).catch(() => [])
      : [];
    const addr = accounts[0] || "";

    if (!addr) {
      setWallet("");
      setAdmin(false);
      setEvents([]);
      return;
    }

    const contract = await getContract();
    if (!contract) return;

    setWallet(addr);
    const owner = await contract.owner();
    const isOrg = await contract.organizers(addr);
    setAdmin(addr.toLowerCase() === owner.toLowerCase() || isOrg);
    await loadData(contract, addr);
  }, [loadData]);

  useEffect(() => {
    const timer = setTimeout(checkWallet, 100);
    if (window.ethereum) {
      const onAccounts = () => checkWallet();
      const onChain = () => window.location.reload();
      window.ethereum.on("accountsChanged", onAccounts);
      window.ethereum.on("chainChanged", onChain);
      return () => {
        clearTimeout(timer);
        window.ethereum.removeListener("accountsChanged", onAccounts);
        window.ethereum.removeListener("chainChanged", onChain);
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
      await loadData(contract, wallet);
    } catch (error) {
      showToast(error?.reason || error?.message || "Transaction failed", "error");
      console.error("Transaction error:", error);
    } finally {
      setBusy(key, false);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedId);
  const isHost = selectedEvent && selectedEvent.host.toLowerCase() === wallet.toLowerCase();
  const isEventOrganizer = selectedEvent?.isEventOrganizer === true;
  const isAuthorized = selectedEvent && (isHost || admin || isEventOrganizer);
  const availableRevenue = selectedEvent 
  ? ethers.formatEther(BigInt(selectedEvent.available || 0)) 
  : "0";
  const hasAvailableRevenue = selectedEvent && selectedEvent.available > 0;

  const formatDate = (timestamp) => {
    if (!timestamp) return "TBD";
    return new Date(timestamp * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  };

  const submitEvent = () => {
    if (!form.name || !form.location || !form.date || !form.price || !form.capacity) {
      showToast("Please fill in all fields", "error");
      return;
    }
    handleTransaction("create", "Event created successfully!", (c) =>
      c.createEvent(form.name, form.location, Math.floor(new Date(form.date).getTime() / 1000), ethers.parseEther(form.price), Number(form.capacity))
    );
    setForm({ name: "", location: "", date: "", price: "", capacity: "" });
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Toast toast={toast} onClose={clearToast} />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Management Console</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight mt-1">Organizer Dashboard</h2>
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
              <span className="block text-[10px] uppercase font-semibold text-slate-400">ETH / USD</span>
              <span className="text-lg font-mono font-bold text-white">{ethPrice}</span>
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
          <input type="text" placeholder="Event Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 outline-none focus:border-violet-500" />
          <input type="text" placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 outline-none focus:border-violet-500" />
          <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 outline-none focus:border-violet-500 [color-scheme:dark]" />
          <input type="text" placeholder="Ticket Price (ETH)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 font-mono outline-none focus:border-violet-500" />
          <input type="number" placeholder="Max Capacity" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            className="w-full md:col-span-2 bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-slate-200 font-mono outline-none focus:border-violet-500" />
        </div>
        <button onClick={submitEvent} disabled={loading.create || !wallet}
          className="mt-6 bg-violet-600 hover:bg-violet-500 disabled:bg-slate-950 disabled:text-slate-600 px-8 py-3 rounded-xl font-bold text-white text-sm transition-all shadow-lg shadow-violet-600/25 cursor-pointer disabled:cursor-not-allowed">
          {loading.create ? "Deploying..." : "Create Event"}
        </button>
      </div>

      {wallet && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-bold text-white">My Events</h3>
            <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-300 font-mono text-xs">{events.length} Found</span>
          </div>

          {events.length === 0 ? (
            <div className="p-12 text-center text-slate-500 bg-slate-900/60 border border-slate-800 rounded-2xl">
              No events found. Create your first event above!
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-4">
              {events.map((event) => (
                <div key={event.id} onClick={() => setSelectedId(event.id)}
                  className={`p-6 cursor-pointer transition-all border rounded-2xl ${selectedId === event.id ? "border-violet-500 bg-violet-950/20 shadow-lg shadow-violet-600/10" : "border-slate-800 hover:border-slate-700 bg-slate-900/60"}`}>
                  <div className="flex justify-between text-xs font-mono font-bold text-violet-400 mb-2">
                    <span>ID #{event.id}</span>
                    <span className={`px-2 py-0.5 rounded-full ${event.active ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                      {event.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <h4 className="text-lg font-bold text-white truncate">{event.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 flex items-center space-x-1">
                    <MapPin className="w-3 h-3" /><span>{event.location}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">📅 {formatDate(event.date)}</p>
                  {event.isEventOrganizer && event.host.toLowerCase() !== wallet.toLowerCase() && (
                    <span className="text-xs text-emerald-400 mt-1 block">🔑 Event Organizer</span>
                  )}
                  <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between text-xs text-slate-400">
                    <span>Sold: <strong className="text-white font-mono">{event.sold} / {event.capacity}</strong></span>
                    <span className="text-violet-400 font-bold flex items-center">Manage <ChevronRight className="w-3 h-3" /></span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedEvent && isAuthorized && (
            <div className="p-8 border border-violet-500/50 rounded-2xl bg-slate-900/80 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-mono text-violet-400">Event ID #{selectedEvent.id}</span>
                  <h3 className="text-2xl font-bold text-white">{selectedEvent.name}</h3>
                  <p className="text-sm text-slate-400 mt-1">📍 {selectedEvent.location} • 📅 {formatDate(selectedEvent.date)}</p>
                  {isHost && <span className="text-xs text-emerald-400 mt-1 block">👑 You are the host of this event</span>}
                  {isEventOrganizer && !isHost && <span className="text-xs text-emerald-400 mt-1 block">🔑 You are an organizer for this event</span>}
                </div>
                <button
                  onClick={() => handleTransaction(
                    selectedEvent.active ? `deact_${selectedEvent.id}` : `act_${selectedEvent.id}`,
                    selectedEvent.active ? "Event deactivated!" : "Event activated!",
                    (c) => selectedEvent.active ? c.deactivateEvent(selectedEvent.id) : c.activateEvent(selectedEvent.id)
                  )}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 border cursor-pointer ${selectedEvent.active ? "bg-rose-500/10 border-rose-500/30 text-rose-300" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"}`}>
                  {selectedEvent.active ? <ToggleLeft className="w-4 h-4" /> : <ToggleRight className="w-4 h-4" />}
                  <span>{selectedEvent.active ? "Deactivate" : "Activate"}</span>
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-xs uppercase font-semibold text-slate-400">Capacity</span>
                  <div className="text-xl font-mono font-bold text-white">{selectedEvent.sold} / {selectedEvent.capacity}</div>
                  <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2">
                    <div className="bg-violet-500 h-1.5 rounded-full transition-all"
                      style={{ width: `${selectedEvent.capacity > 0 ? (selectedEvent.sold / selectedEvent.capacity) * 100 : 0}%` }} />
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-xs uppercase font-semibold text-slate-400">Revenue</span>
                  <div className="text-xl font-mono font-bold text-amber-400">{availableRevenue} ETH</div>
                  <p className="text-xs text-slate-500">
                    {selectedEvent.sold === 0 ? "💰 No tickets sold" : !hasAvailableRevenue ? "✅ Withdrawn - waiting for new sales" : "💰 Available"}
                  </p>
                </div>
              </div>

              {selectedEvent.sold === 0 && (
                <div className="text-center py-4 text-slate-400 text-sm border border-slate-800 rounded-xl bg-slate-950/50">No Tickets Sold Yet</div>
              )}

              {selectedEvent.sold > 0 && hasAvailableRevenue && (
                <button
                  onClick={() => handleTransaction(`withdraw_${selectedEvent.id}`, "Revenue withdrawn successfully!", (c) => c.withdrawEventRevenue(selectedEvent.id))}
                  disabled={loading[`withdraw_${selectedEvent.id}`]}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-slate-950 disabled:text-slate-600 text-slate-950 font-bold px-6 py-3 rounded-xl text-sm shadow-lg flex items-center justify-center space-x-2 cursor-pointer disabled:cursor-not-allowed transition-all">
                  <Wallet className="w-4 h-4" />
                  <span>{loading[`withdraw_${selectedEvent.id}`] ? "Processing..." : "Withdraw Revenue"}</span>
                </button>
              )}

              {selectedEvent.sold > 0 && !hasAvailableRevenue && (
                <div className="text-center py-4 text-emerald-400 text-sm border border-emerald-500/20 rounded-xl bg-emerald-950/20">
                  ✅ All revenue has been withdrawn
                </div>
              )}

              {isHost && (
                <div className="pt-6 border-t border-slate-800">
                  <OrganizerManager
                    title="Event Organizers"
                    addValue={eventOrgInput.add}
                    removeValue={eventOrgInput.remove}
                    onAddChange={(v) => setEventOrgInput({ ...eventOrgInput, add: v })}
                    onRemoveChange={(v) => setEventOrgInput({ ...eventOrgInput, remove: v })}
                    onAdd={() => {
                      if (!eventOrgInput.add) return showToast("Enter a wallet address", "error");
                      handleTransaction("addEventOrg", "Event organizer added!", (c) => c.addEventOrganizer(selectedEvent.id, eventOrgInput.add));
                    }}
                    onRemove={() => {
                      if (!eventOrgInput.remove) return showToast("Enter a wallet address", "error");
                      handleTransaction("removeEventOrg", "Event organizer removed!", (c) => c.removeEventOrganizer(selectedEvent.id, eventOrgInput.remove));
                    }}
                    list={eventOrgsList}
                    colorClass="text-emerald-400"
                    listColorClass="text-emerald-300"
                    btnClass="bg-emerald-600 hover:bg-emerald-500"
                    focusClass="focus:border-emerald-500"
                  />
                </div>
              )}

              {admin && !isHost && (
                <div className="pt-6 border-t border-slate-800">
                  <p className="text-xs text-slate-400 mb-4">🔐 Global organizers can manage ALL events, not just this one.</p>
                  <OrganizerManager
                    title="Global Organizers"
                    addValue={orgInput.add}
                    removeValue={orgInput.remove}
                    onAddChange={(v) => setOrgInput({ ...orgInput, add: v })}
                    onRemoveChange={(v) => setOrgInput({ ...orgInput, remove: v })}
                    onAdd={() => {
                      if (!orgInput.add) return showToast("Enter a wallet address", "error");
                      handleTransaction("addOrg", "Global organizer added!", (c) => c.addOrganizer(orgInput.add));
                    }}
                    onRemove={() => {
                      if (!orgInput.remove) return showToast("Enter a wallet address", "error");
                      handleTransaction("removeOrg", "Global organizer removed!", (c) => c.removeOrganizer(orgInput.remove));
                    }}
                    list={orgsList}
                    colorClass="text-violet-400"
                    listColorClass="text-violet-300"
                    btnClass="bg-violet-600 hover:bg-violet-500"
                    focusClass="focus:border-violet-500"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}