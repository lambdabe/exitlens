"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function Header() {
  return (
    <header className="border-b border-zinc-800/80 sticky top-0 z-40 bg-[#0a0b10]/90 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <a href="/" className="font-bold tracking-tight text-lg">
          EXIT<span className="text-emerald-400">LENS</span>
          <span className="ml-3 text-[10px] uppercase tracking-widest text-zinc-500 font-medium hidden sm:inline">Solana exit analytics</span>
        </a>
        <nav className="flex items-center gap-5 text-sm">
          <a href="/" className="text-zinc-400 hover:text-white">Scanner</a>
          <a href="/wallet" className="text-zinc-400 hover:text-white">My Wallet</a>
          <a href="/methodology" className="text-zinc-400 hover:text-white">Methodology</a>
          <WalletMultiButton />
        </nav>
      </div>
    </header>
  );
}
