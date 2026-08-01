import { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import NetworkBanner from "./components/NetworkBanner";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Tickets from "./pages/Tickets";
import HostPortal from "./pages/HostPortal";

function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const triggerRefresh = () => {
      setRefreshKey((prev) => prev + 1);
    };

    // 1. Listen directly to MetaMask / Web3 provider changes (Connect, Disconnect, Account Switch)
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", triggerRefresh);
      window.ethereum.on("chainChanged", triggerRefresh);
    }

    // 2. Listen to custom app triggers (transactions, button actions, etc.)
    window.addEventListener("app-data-changed", triggerRefresh);
    window.addEventListener("walletConnected", triggerRefresh);

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener("accountsChanged", triggerRefresh);
        window.ethereum.removeListener("chainChanged", triggerRefresh);
      }
      window.removeEventListener("app-data-changed", triggerRefresh);
      window.removeEventListener("walletConnected", triggerRefresh);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-violet-600 selection:text-white flex flex-col justify-between">
      <div>
        {/* Top Navigation & Network Status */}
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
        <NetworkBanner />

        {/* Dynamic Active Page View (key prop forces instant component re-mount & data fetch) */}
        <main className="py-8">
          {activeTab === "home" && <Home key={refreshKey} />}
          {activeTab === "tickets" && <Tickets key={refreshKey} />}
          {activeTab === "host" && <HostPortal key={refreshKey} />}
        </main>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default App;