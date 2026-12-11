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
      <body className="bg-[#0a0b10] text-zinc-100 antialiased min-h-screen">
        <WalletProviders>
          <Header />
          <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
          <footer className="border-t border-zinc-800/80 mt-16 py-6 text-center text-xs text-zinc-600">
            Data: CoinGecko API (GeckoTerminal onchain data) · Exitability Score is an estimate, not financial advice.
          </footer>
        </WalletProviders>
      </body>
    </html>
  );
}
