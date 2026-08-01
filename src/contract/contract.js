import { ethers } from "ethers";
import abi from "./abi.json";

const CONTRACT_ADDRESS = "0xb617b19E5103228330DD7db8defF83caEECbD205";
export const SEPOLIA_CHAIN_ID = "0xaa36a7"; // 11155111 in hex

export async function getContract() {
    if (!window.ethereum) {
        alert("Please install MetaMask");
        return null;
    }

    await window.ethereum.request({
        method: "eth_requestAccounts",
    });

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();

    const finalAbi = Array.isArray(abi) ? abi : abi.abi;

    const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        finalAbi,
        signer
    );

    return contract;
}

// 🔑 NEW: Forces MetaMask to open the account picker popup when connecting
export async function connectWalletWithPrompt() {
    if (!window.ethereum) {
        alert("Please install MetaMask");
        return null;
    }
    try {
        // This forces MetaMask to revoke/re-request permissions and open the account selector modal
        await window.ethereum.request({
            method: "wallet_requestPermissions",
            params: [{ eth_accounts: {} }],
        });
        
        // After selecting the account, fetch it normally
        const accounts = await window.ethereum.request({
            method: "eth_requestAccounts",
        });
        
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        return { signer, address: accounts[0] };
    } catch (err) {
        console.error("User rejected connection prompt", err);
        return null;
    }
}

export async function getConnectedAddress() {
    if (!window.ethereum) return null;
    const accounts = await window.ethereum.request({ method: "eth_accounts" });
    return accounts[0] || null;
}

export async function isOnSepolia() {
    if (!window.ethereum) return false;
    const chainId = await window.ethereum.request({ method: "eth_chainId" });
    return chainId === SEPOLIA_CHAIN_ID;
}

// Checks the app-level "Disconnect" state set in Navbar (see disconnectWallet)
export function isWalletDisconnected() {
    return localStorage.getItem("walletDisconnected") === "true";
}