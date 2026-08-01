import { useState } from "react";
import Organizer from "./Organizer";
import Verify from "./Verify";
import { Calendar, QrCode } from "lucide-react";

function HostPortal() {
  const [subTab, setSubTab] = useState("manage");

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Switcher */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center space-x-2 bg-slate-900/60 border border-slate-800 p-1.5 rounded-2xl w-fit">
          <button
            onClick={() => setSubTab("manage")}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              subTab === "manage"
                ? "bg-violet-600 text-white shadow-md shadow-violet-600/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Event Management</span>
          </button>

          <button
            onClick={() => setSubTab("verify")}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              subTab === "verify"
                ? "bg-violet-600 text-white shadow-md shadow-violet-600/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Gatekeeper Check-In</span>
          </button>
        </div>
      </div>

      {/* Conditional Active View */}
      <div>
        {subTab === "manage" ? <Organizer /> : <Verify />}
      </div>
    </div>
  );
}

export default HostPortal;