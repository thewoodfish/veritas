"use client";

import { useState } from "react";
import { STROOPS_PER_XLM, VERIFIER_CONTRACT_ID } from "@/lib/constants";

interface VerificationRecord {
  liabilities: number;
  ledger: number;
  solvent: boolean;
}

export default function VerifyPage() {
  const [record, setRecord] = useState<VerificationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchResult() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/last-check");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRecord(data.result);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  const liabilitiesXlm = record
    ? (record.liabilities / STROOPS_PER_XLM).toLocaleString()
    : null;

  return (
    <div className="space-y-8">

      {/* Header */}
      <div>
        <div className="text-xs text-green-700 font-semibold uppercase tracking-widest mb-3">
          Public · Anyone can verify
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Verify Solvency</h1>
        <p className="text-gray-500 text-sm mt-1">
          On-chain proof result. No reserve details revealed — only the verdict.
        </p>
      </div>

      {/* Check button */}
      <button
        onClick={fetchResult}
        disabled={loading}
        className="flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-gray-600 text-white text-sm rounded transition-colors disabled:opacity-40"
      >
        {loading ? (
          <>
            <span className="inline-block w-3 h-3 border border-gray-500 border-t-white rounded-full animate-spin" />
            Checking chain…
          </>
        ) : (
          "Check On-Chain Result"
        )}
      </button>

      {error && (
        <div className="border border-red-900 bg-red-950/50 rounded-lg px-5 py-4 text-red-400 text-xs">
          {error}
        </div>
      )}

      {!record && !error && !loading && (
        <div className="text-gray-700 text-sm">No result loaded yet.</div>
      )}

      {record && (
        <div className="border border-gray-800 rounded-lg overflow-hidden">

          {/* Verdict */}
          <div className={`px-8 py-12 text-center border-b ${
            record.solvent
              ? "bg-green-950/30 border-green-900"
              : "bg-red-950/30 border-red-900"
          }`}>
            <div className={`text-7xl font-bold tracking-widest mb-2 ${
              record.solvent ? "text-green-400" : "text-red-400"
            }`}>
              {record.solvent ? "✓" : "✗"}
            </div>
            <div className={`text-2xl font-bold tracking-widest mt-2 ${
              record.solvent ? "text-green-300" : "text-red-300"
            }`}>
              {record.solvent ? "SOLVENT" : "INSOLVENT"}
            </div>
            <div className="text-gray-600 text-xs mt-4 max-w-xs mx-auto leading-relaxed">
              Proven by UltraHonk ZK proof.
              Verified on-chain by Soroban contract.
            </div>
          </div>

          {/* Public facts */}
          <div className="divide-y divide-gray-900">
            <div className="flex justify-between items-center px-5 py-3.5 text-sm">
              <span className="text-gray-500">Liabilities</span>
              <span className="text-white tabular-nums">{liabilitiesXlm} XLM</span>
            </div>
            <div className="flex justify-between items-center px-5 py-3.5 text-sm">
              <span className="text-gray-500">Ledger</span>
              <a
                href={`https://stellar.expert/explorer/testnet/ledger/${record.ledger}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-400 hover:text-indigo-300 tabular-nums underline underline-offset-2"
              >
                {record.ledger.toLocaleString()}
              </a>
            </div>
          </div>

          {/* What's hidden */}
          <div className="border-t border-gray-800 px-5 py-4 bg-gray-900/50">
            <div className="text-xs text-gray-600 uppercase tracking-wider mb-3">Not revealed</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {["Reserve account addresses", "Individual balances", "Total reserve sum", "Number of accounts"].map((item) => (
                <div key={item} className="flex items-center gap-2 text-gray-600">
                  <span className="text-gray-700">—</span>
                  {item}
                </div>
              ))}
            </div>
          </div>

          {/* Contract */}
          <div className="border-t border-gray-800 px-5 py-3 flex justify-between items-center text-xs">
            <span className="text-gray-700">Verifier contract</span>
            <a
              href={`https://stellar.expert/explorer/testnet/contract/${VERIFIER_CONTRACT_ID}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-500 hover:text-gray-300 font-mono transition-colors"
            >
              {VERIFIER_CONTRACT_ID.slice(0, 16)}…
            </a>
          </div>

          {/* Disclaimer */}
          <div className="border-t border-gray-800 px-5 py-3 text-xs text-gray-700 leading-relaxed">
            Proves sum(reserves) &ge; liabilities. Does not prove issuer controls those accounts.
            Not a substitute for a full attestation.
          </div>
        </div>
      )}
    </div>
  );
}
