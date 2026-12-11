import type { Metadata } from "next";
import { WalletProviders } from "@/components/WalletProviders";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "EXITLENS — Can you actually exit?",
  description: "The market cap is a lie. EXITLENS measures how much money can actually exit a Solana token without destroying its price.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0f172a] text-[#f8fafc] antialiased min-h-screen">
        <WalletProviders>
          <Header />
          <main className="max-w-7xl mx-auto px-4 py-10">{children}</main>
          <footer className="border-t border-[#334155] mt-16 py-8">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#94a3b8]">
              <span className="font-semibold tracking-widest uppercase">Exit<span className="text-[#f59e0b]">lens</span></span>
              <span>Data: CoinGecko API (GeckoTerminal onchain) · Exitability Score is an estimate, not financial advice.</span>
              <span><a href="https://github.com/lambdabe/exitlens" className="hover:text-[#f59e0b]">GitHub ↗</a></span>
            </div>
          </footer>
        </WalletProviders>
      </body>
    </html>
  );
}
