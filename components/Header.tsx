"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function Header() {
  return (
    <header className="sticky top-0 z-40 bg-[#0f172a]/95 backdrop-blur border-b border-[#334155]">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <a href="/" className="font-bold tracking-tight text-lg flex items-center gap-3">
          <span className="w-7 h-7 rounded-lg bg-[#f59e0b] text-[#0f172a] flex items-center justify-center font-black text-sm">X</span>
          EXIT<span className="text-[#f59e0b] -ml-2">LENS</span>
        </a>
        <nav className="flex items-center gap-6 text-sm">
          <a href="/" className="text-[#94a3b8] hover:text-[#f59e0b] font-medium transition-colors duration-200">Scanner</a>
          <a href="/wallet" className="text-[#94a3b8] hover:text-[#f59e0b] font-medium transition-colors duration-200">My Wallet</a>
          <a href="/methodology" className="text-[#94a3b8] hover:text-[#f59e0b] font-medium transition-colors duration-200">Methodology</a>
          <WalletMultiButton />
        </nav>
      </div>
    </header>
  );
}
