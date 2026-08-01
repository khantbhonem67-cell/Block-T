function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-800 bg-slate-950">
      <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-violet-400">
            Event Ticket System
          </h2>
          <p className="text-slate-400 mt-2 text-sm">
            Secure NFT Event Ticketing on Ethereum Sepolia
          </p>
        </div>

        <div className="text-slate-500 mt-5 md:mt-0 text-sm">
          © 2026 Blockchain Final Project
        </div>
      </div>
    </footer>
  );
}

export default Footer;