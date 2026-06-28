"use client";

import { useState } from "react";
import { STROOPS_PER_XLM, VERIFIER_CONTRACT_ID } from "@/lib/constants";

interface VerificationRecord {
  liabilities: number;
  ledger: number;
  solvent: boolean;
  account_commitment: string; // hex string
}

type Tab = "result" | "history" | "circuit";

export default function VerifyPage() {
  const [tab, setTab] = useState<Tab>("result");
  const [record, setRecord] = useState<VerificationRecord | null>(null);
  const [history, setHistory] = useState<VerificationRecord[] | null>(null);
  const [circuitSource, setCircuitSource] = useState<string | null>(null);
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

  async function fetchHistory() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setHistory(data.history);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function fetchCircuit() {
    if (circuitSource) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/circuit-source");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCircuitSource(data.source);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function handleTab(t: Tab) {
    setTab(t);
    setError("");
    if (t === "history" && !history) fetchHistory();
    if (t === "circuit") fetchCircuit();
  }

  const liabilitiesXlm = record
    ? (record.liabilities / STROOPS_PER_XLM).toLocaleString()
    : null;

  const shortCommitment = (hex: string) =>
    `0x${hex.slice(0, 8)}…${hex.slice(-6)}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="text-xs text-green-700 font-semibold uppercase tracking-widest mb-3">
          Public · Anyone can verify
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Verify Solvency</h1>
        <p className="text-gray-500 text-sm mt-1">
          On-chain proof result. No reserve details revealed.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-gray-800">
        {(["result", "history", "circuit"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => handleTab(t)}
            className={`px-4 py-2 text-xs uppercase tracking-widest font-semibold border-b-2 transition-colors -mb-px ${
              tab === t
                ? "border-white text-white"
                : "border-transparent text-gray-600 hover:text-gray-400"
            }`}
          >
            {t === "result" ? "Latest" : t === "history" ? "History" : "Circuit"}
          </button>
        ))}
      </div>

      {error && (
        <div className="border border-red-900 bg-red-950/50 rounded-lg px-5 py-4 text-red-400 text-xs">
          {error}
        </div>
      )}

      {/* LATEST TAB */}
      {tab === "result" && (
        <div className="space-y-4">
          <button
            onClick={fetchResult}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-gray-600 text-white text-sm rounded transition-colors disabled:opacity-40"
          >
            {loading ? (
              <>
                <span className="w-3 h-3 border border-gray-500 border-t-white rounded-full animate-spin inline-block" />
                Checking chain…
              </>
            ) : "Check On-Chain Result"}
          </button>

          {!record && !error && !loading && (
            <div className="text-gray-700 text-sm">No result loaded yet.</div>
          )}

          {record && <RecordCard record={record} liabilitiesXlm={liabilitiesXlm!} shortCommitment={shortCommitment} />}
        </div>
      )}

      {/* HISTORY TAB */}
      {tab === "history" && (
        <div className="space-y-3">
          {loading && <div className="text-gray-600 text-sm">Loading history…</div>}
          {!loading && history !== null && history.length === 0 && (
            <div className="text-gray-700 text-sm">No proofs on record yet.</div>
          )}
          {history && [...history].reverse().map((r, i) => (
            <div key={i} className="border border-gray-800 rounded-lg overflow-hidden">
              <div className={`px-4 py-3 flex items-center justify-between border-b border-gray-800 ${
                r.solvent ? "bg-green-950/20" : "bg-red-950/20"
              }`}>
                <div className="flex items-center gap-3">
                  <span className={`text-lg font-bold ${r.solvent ? "text-green-400" : "text-red-400"}`}>
                    {r.solvent ? "✓" : "✗"}
                  </span>
                  <span className={`text-sm font-semibold ${r.solvent ? "text-green-300" : "text-red-300"}`}>
                    {r.solvent ? "SOLVENT" : "INSOLVENT"}
                  </span>
                </div>
                <a
                  href={`https://stellar.expert/explorer/testnet/ledger/${r.ledger}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-indigo-400 hover:text-indigo-300 tabular-nums underline underline-offset-2"
                >
                  Ledger {r.ledger.toLocaleString()}
                </a>
              </div>
              <div className="px-4 py-2.5 flex justify-between text-xs text-gray-600">
                <span>Liabilities: {(r.liabilities / STROOPS_PER_XLM).toLocaleString()} XLM</span>
                <span className="font-mono">{shortCommitment(r.account_commitment)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CIRCUIT TAB */}
      {tab === "circuit" && (
        <div className="space-y-3">
          {loading && <div className="text-gray-600 text-sm">Loading circuit source…</div>}
          {circuitSource && (
            <div>
              <div className="text-xs text-gray-600 uppercase tracking-wider mb-2">
                circuits/solvency_proof/src/main.nr — the exact code being proven
              </div>
              <pre className="bg-gray-900 border border-gray-800 rounded-lg p-5 text-xs text-gray-300 overflow-x-auto leading-relaxed whitespace-pre-wrap">
                {circuitSource}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Footer — always visible */}
      {record && tab === "result" && (
        <div className="border border-gray-800 rounded-lg overflow-hidden text-xs">
          <div className="border-b border-gray-800 px-5 py-3 flex justify-between text-gray-600">
            <span>Verifier contract</span>
            <a
              href={`https://stellar.expert/explorer/testnet/contract/${VERIFIER_CONTRACT_ID}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-500 hover:text-gray-300 font-mono"
            >
              {VERIFIER_CONTRACT_ID.slice(0, 16)}…
            </a>
          </div>
          <div className="px-5 py-3 text-gray-700 leading-relaxed">
            Proves sum(reserves) &ge; liabilities. Does not prove issuer controls those accounts.
            Not a substitute for a full attestation.
          </div>
        </div>
      )}
    </div>
  );
}

function RecordCard({
  record,
  liabilitiesXlm,
  shortCommitment,
}: {
  record: VerificationRecord;
  liabilitiesXlm: string;
  shortCommitment: (h: string) => string;
}) {
  return (
    <div className="border border-gray-800 rounded-lg overflow-hidden">
      {/* Verdict */}
      <div className={`px-8 py-12 text-center border-b ${
        record.solvent ? "bg-green-950/30 border-green-900" : "bg-red-950/30 border-red-900"
      }`}>
        <div className={`text-7xl font-bold mb-2 ${record.solvent ? "text-green-400" : "text-red-400"}`}>
          {record.solvent ? "✓" : "✗"}
        </div>
        <div className={`text-2xl font-bold tracking-widest mt-2 ${record.solvent ? "text-green-300" : "text-red-300"}`}>
          {record.solvent ? "SOLVENT" : "INSOLVENT"}
        </div>
        <div className="text-gray-600 text-xs mt-4 leading-relaxed">
          UltraHonk ZK proof · verified on-chain by Soroban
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
        <div className="flex justify-between items-center px-5 py-3.5 text-sm">
          <span className="text-gray-500">Account commitment</span>
          <span className="text-gray-400 font-mono text-xs" title={record.account_commitment}>
            {shortCommitment(record.account_commitment)}
          </span>
        </div>
      </div>

      {/* What's hidden */}
      <div className="border-t border-gray-800 px-5 py-4 bg-gray-900/50">
        <div className="text-xs text-gray-600 uppercase tracking-wider mb-3">Not revealed</div>
        <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
          {["Reserve account addresses", "Individual balances", "Total reserve sum", "Number of accounts"].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <span className="text-gray-700">—</span>{item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
