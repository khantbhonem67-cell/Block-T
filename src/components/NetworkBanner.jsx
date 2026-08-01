import { useState, useEffect, useCallback } from "react";
import { isOnSepolia } from "../contract/contract";
import { AlertTriangle } from "lucide-react";

function NetworkBanner() {
  const [wrongNetwork, setWrongNetwork] = useState(false);

  const checkNetwork = useCallback(async () => {
    const onSepolia = await isOnSepolia();
    setWrongNetwork(!onSepolia);
  }, []);

  useEffect(() => {
    const init = async () => {
      await checkNetwork();
    };
    init();

    if (window.ethereum) {
      window.ethereum.on("chainChanged", checkNetwork);
      return () => window.ethereum.removeListener("chainChanged", checkNetwork);
    }
  }, [checkNetwork]);

  if (!wrongNetwork) return null;

  return (
    <div className="bg-amber-500/10 border-b border-amber-500/30 text-amber-300 px-4 py-2.5 text-center text-xs sm:text-sm font-semibold flex items-center justify-center space-x-2 backdrop-blur-md">
      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 animate-pulse" />
      <span>Please switch MetaMask to the Ethereum Sepolia test network</span>
    </div>
  );
}

export default NetworkBanner;