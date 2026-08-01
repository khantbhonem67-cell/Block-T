import { Info, CheckCircle2, Cpu, Shield } from "lucide-react";

function About() {
  const features = [
    "Create & Manage Events On-Chain",
    "Mint Immutable NFT Tickets",
    "Verify Ticket Ownership & Validity",
    "Secure Gatekeeper Check-In System",
    "Prevention of Duplicate Check-Ins",
    "MetaMask & Web3 Wallet Integration",
  ];

  const technologies = [
    { name: "Solidity", desc: "Smart contract logic" },
    { name: "OpenZeppelin ERC721", desc: "Standard NFT implementation" },
    { name: "Ethereum Sepolia", desc: "Testnet deployment network" },
    { name: "MetaMask", desc: "Web3 wallet provider" },
    { name: "React", desc: "Frontend user interface" },
    { name: "Tailwind CSS", desc: "Modern styling & glass-morphism" },
    { name: "Ethers.js", desc: "Blockchain provider interaction" },
    { name: "Remix IDE", desc: "Contract compilation & deployment" },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Header */}
      <div className="border-b border-slate-800/80 pb-6 space-y-1">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-violet-600/10 border border-violet-600/20 text-violet-400 text-xs font-semibold uppercase tracking-wider">
          <Info className="w-3.5 h-3.5" />
          <span>System Documentation</span>
        </div>
        <h2 className="text-3xl font-extrabold text-white tracking-tight">
          About This Project
        </h2>
      </div>

      {/* Main Overview Card */}
      <div className="glass-card p-8 space-y-4">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-violet-600/10 text-violet-400 border border-violet-600/20">
            <Shield className="w-6 h-6" />
          </div>
          <h3 className="text-2xl font-bold text-white tracking-tight">
            Decentralized Event Ticket Management System
          </h3>
        </div>
        <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
          A decentralized ticketing platform where event tickets are minted as NFTs on Ethereum Sepolia. 
          Event organizers create events and issue NFT tickets directly to attendees through smart contracts. 
          Ticket ownership is verified on-chain, preventing counterfeit tickets and duplicate check-ins while 
          ensuring secure and transparent event management.
        </p>
      </div>

      {/* Two-Column Grid: Features & Technologies */}
      <div className="grid md:grid-cols-2 gap-8">
        {/* Features Box */}
        <div className="glass-card p-8 space-y-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2.5 mb-6">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-white">Platform Features</h3>
            </div>
            <ul className="space-y-3.5">
              {features.map((feature, index) => (
                <li key={index} className="flex items-center text-sm text-slate-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400 mr-3 shrink-0 shadow-[0_0_8px_rgba(168,85,247,0.5)]"></span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Technologies Box */}
        <div className="glass-card p-8 space-y-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2.5 mb-6">
              <div className="p-2 rounded-xl bg-violet-600/10 text-violet-400 border border-violet-600/20">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-white">Technology Stack</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {technologies.map((tech, index) => (
                <div key={index} className="bg-slate-950/60 border border-slate-800/80 p-3 rounded-xl">
                  <p className="text-xs font-bold text-violet-300">{tech.name}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{tech.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default About;