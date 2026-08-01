import { MapPin, Coins, Users, Activity, Calendar } from "lucide-react";

function EventCard({ event, onBuy }) {
  const formatDate = (timestamp) => {
    if (!timestamp) return "TBD";
    return new Date(timestamp * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_20px_rgba(6,182,212,0.25)] hover:border-cyan-500/50 flex flex-col justify-between">

      <h2 className="text-2xl font-bold text-slate-100 mb-6">
        {event.name}
      </h2>

      <div className="space-y-3 text-slate-300">
        
        <p className="flex items-center text-slate-300">
          <Calendar className="w-5 h-5 mr-3 text-cyan-400" /> 
          {formatDate(event.date)}
        </p>
        
        <p className="flex items-center">
          <MapPin className="w-5 h-5 mr-3 text-cyan-400" /> {event.location}
        </p>
        <p className="flex items-center text-cyan-300 font-semibold">
          <Coins className="w-5 h-5 mr-3 text-cyan-400" /> {event.price} ETH
        </p>
        <p className="flex items-center">
          <Users className="w-5 h-5 mr-3 text-slate-400" /> {event.sold} / {event.capacity}
        </p>
        <p className="flex items-center pt-2">
           <Activity className="w-5 h-5 mr-3 text-slate-400" />
           <span className={`text-xs font-bold px-2 py-1 rounded-md ${event.active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
              {event.active ? "ACTIVE" : "INACTIVE"}
           </span>
        </p>
      </div>

      <button
        onClick={() => onBuy(event.id, event.price)}
        disabled={!event.active}
        className="w-full mt-8 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:border-slate-700 disabled:border py-3 rounded-xl font-bold text-slate-900 transition-colors"
      >
        Buy Ticket
      </button>

    </div>
  );
}

export default EventCard;