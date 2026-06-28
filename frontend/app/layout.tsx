import type { Metadata } from "next";
import "./globals.css";
import { NavLinks } from "./nav-links";

export const metadata: Metadata = {
  title: "Veritas — Proof of Solvency",
  description: "Zero-knowledge solvency proofs for Stellar RWA issuers",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-screen bg-gray-950 text-gray-100 font-mono antialiased">
        <nav className="sticky top-0 z-50 border-b border-gray-800 bg-gray-950/90 backdrop-blur-sm px-6 py-4 flex items-center gap-4">
          <a href="/" className="flex items-center gap-2.5">
            <span className="text-white font-bold tracking-widest text-xl">VERITAS</span>
            <span className="text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-800 bg-indigo-950 rounded px-1.5 py-0.5">
              ZK
            </span>
          </a>
          <span className="text-gray-700 text-xs hidden sm:block">·</span>
          <span className="text-gray-600 text-xs hidden sm:block">proof-of-solvency · Stellar testnet</span>
          <NavLinks />
        </nav>
        <main className="max-w-2xl mx-auto px-6 py-12">{children}</main>
      </body>
    </html>
  );
}
