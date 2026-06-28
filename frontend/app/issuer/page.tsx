"use client";

import { useState } from "react";
import { RESERVE_ACCOUNTS, STROOPS_PER_XLM } from "@/lib/constants";

type Step = "idle" | "fetching" | "ready" | "proving" | "submitting" | "done" | "error";

interface Balance {
  address: string;
  stroops: string;
}

interface ProofResult {
  proofHex: string;
  publicInputsHex: string;
  vkHex: string;
  liabilities: string;
  accountCommitmentHex: string;
}

function xlmFromStroops(stroops: number): string {
  return (stroops / STROOPS_PER_XLM).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function StepDot({ n, active, done }: { n: number; active: boolean; done: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-colors ${
          done
            ? "bg-green-900 border-green-700 text-green-300"
            : active
            ? "bg-indigo-900 border-indigo-600 text-indigo-200"
            : "bg-gray-900 border-gray-700 text-gray-600"
        }`}
      >
        {done ? "✓" : n}
      </div>
    </div>
  );
}

export default function IssuerPage() {
  const [step, setStep] = useState<Step>("idle");
  const [balances, setBalances] = useState<Balance[]>([]);
  const [liabilitiesXlm, setLiabilitiesXlm] = useState("30000");
  const [proof, setProof] = useState<ProofResult | null>(null);
  const [txResult, setTxResult] = useState<string>("");
  const [error, setError] = useState<string>("");

  const liabilitiesStroops = (parseInt(liabilitiesXlm || "0") * STROOPS_PER_XLM).toString();
  const totalStroops = balances.reduce((acc, b) => acc + parseInt(b.stroops), 0);
  const solventPrediction = balances.length > 0 && totalStroops >= parseInt(liabilitiesStroops);

  const hasBalances = balances.length > 0;
  const hasProof = proof !== null;
  const isDone = step === "done";

  async function fetchBalances() {
    setStep("fetching");
    setError("");
    try {
      const res = await fetch("/api/balances");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBalances(data.balances);
      setStep("ready");
    } catch (err) {
      setError(String(err));
      setStep("error");
    }
  }

  async function generateProof() {
    setStep("proving");
    setError("");
    try {
      const res = await fetch("/api/generate-proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          balances: balances.map((b) => b.stroops),
          liabilities: liabilitiesStroops,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProof(data);
      setStep("ready");
    } catch (err) {
      setError(String(err));
      setStep("error");
    }
  }

  async function submitProof() {
    if (!proof) return;
    setStep("submitting");
    setError("");
    try {
      const res = await fetch("/api/submit-proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proofHex: proof.proofHex,
          publicInputsHex: proof.publicInputsHex,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTxResult(data.output ?? "Success");
      setStep("done");
    } catch (err) {
      setError(String(err));
      setStep("error");
    }
  }

  return (
    <div className="space-y-8">

      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs text-amber-600 font-semibold uppercase tracking-widest border border-amber-900 bg-amber-950/40 rounded px-2 py-0.5">
            Private — Issuer Only
          </span>
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Issuer Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">
          Balances stay local. Only the proof and liabilities figure go on-chain.
        </p>
      </div>

      {/* Step progress */}
      <div className="flex items-center gap-0">
        {[
          { n: 1, label: "Balances", done: hasBalances },
          { n: 2, label: "Liabilities", done: hasBalances },
          { n: 3, label: "Prove", done: hasProof },
          { n: 4, label: "Submit", done: isDone },
        ].map((s, i) => (
          <div key={s.n} className="flex items-center">
            <div className="flex flex-col items-center gap-1 w-20">
              <StepDot n={s.n} active={!s.done} done={s.done} />
              <span className={`text-[10px] uppercase tracking-wider ${s.done ? "text-green-600" : "text-gray-600"}`}>
                {s.label}
              </span>
            </div>
            {i < 3 && (
              <div className={`flex-1 h-px w-8 mb-4 ${s.done ? "bg-green-800" : "bg-gray-800"}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Balances */}
      <div className={`border rounded-lg overflow-hidden transition-colors ${hasBalances ? "border-gray-700" : "border-gray-800"}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-600 w-5">01</span>
            <span className="text-sm font-semibold text-gray-200">Reserve Balances</span>
            <span className="text-xs text-gray-700">· private</span>
          </div>
          <button
            onClick={fetchBalances}
            disabled={step === "fetching"}
            className="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-gray-200 rounded transition-colors disabled:opacity-40"
          >
            {step === "fetching" ? "Fetching…" : hasBalances ? "Refresh" : "Fetch from Horizon"}
          </button>
        </div>

        <div className="px-5 py-4">
          {!hasBalances ? (
            <p className="text-gray-700 text-sm">No balances loaded.</p>
          ) : (
            <div className="space-y-0">
              {balances.map((b, i) => (
                <div key={b.address} className="flex justify-between items-center py-2 border-b border-gray-900 last:border-0">
                  <span className="text-gray-600 text-xs font-mono">
                    {RESERVE_ACCOUNTS[i].slice(0, 6)}…{RESERVE_ACCOUNTS[i].slice(-4)}
                  </span>
                  <span className="text-gray-300 text-sm tabular-nums">
                    {xlmFromStroops(parseInt(b.stroops))}
                    <span className="text-gray-600 text-xs ml-1">XLM</span>
                  </span>
                </div>
              ))}
              <div className="flex justify-between items-center pt-3">
                <span className="text-xs text-gray-500 uppercase tracking-wider">Total reserves</span>
                <span className="text-white font-semibold tabular-nums">
                  {xlmFromStroops(totalStroops)}
                  <span className="text-gray-500 text-xs ml-1">XLM</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Liabilities */}
      <div className="border border-gray-800 rounded-lg overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-800">
          <span className="text-xs font-bold text-gray-600 w-5">02</span>
          <span className="text-sm font-semibold text-gray-200">Liabilities</span>
          <span className="text-xs text-gray-700">· public input</span>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="number"
              value={liabilitiesXlm}
              onChange={(e) => setLiabilitiesXlm(e.target.value)}
              className="bg-gray-900 border border-gray-700 focus:border-indigo-700 rounded px-3 py-2 text-white text-sm w-36 focus:outline-none transition-colors tabular-nums"
            />
            <span className="text-gray-500 text-sm">XLM outstanding</span>
          </div>

          {hasBalances && (
            <div className={`flex items-center gap-3 rounded px-4 py-3 text-sm font-semibold ${
              solventPrediction
                ? "bg-green-950/50 border border-green-900 text-green-300"
                : "bg-red-950/50 border border-red-900 text-red-300"
            }`}>
              <span>{solventPrediction ? "✓" : "✗"}</span>
              <span>Predicted: {solventPrediction ? "SOLVENT" : "INSOLVENT"}</span>
              <span className="text-xs font-normal ml-auto text-current opacity-60">
                {xlmFromStroops(totalStroops)} reserves · {parseInt(liabilitiesXlm || "0").toLocaleString()} liabilities
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Step 3: Prove */}
      <div className={`border rounded-lg overflow-hidden transition-colors ${hasProof ? "border-gray-700" : "border-gray-800"}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-600 w-5">03</span>
            <span className="text-sm font-semibold text-gray-200">Generate ZK Proof</span>
          </div>
          <button
            onClick={generateProof}
            disabled={!hasBalances || step === "proving"}
            className="px-3 py-1.5 text-xs bg-indigo-900 hover:bg-indigo-800 border border-indigo-700 text-indigo-200 rounded transition-colors disabled:opacity-40"
          >
            {step === "proving" ? "Proving… (10–30s)" : "Generate Proof"}
          </button>
        </div>
        <div className="px-5 py-4">
          {!hasProof ? (
            <p className="text-gray-700 text-xs">
              Noir witness + UltraHonk proof generated locally. Balances never leave this machine.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-gray-500">
                <span>Proof size</span>
                <span className="tabular-nums">{proof.proofHex.length / 2} bytes</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>Public inputs</span>
                <span className="tabular-nums">{proof.publicInputsHex.length / 2} bytes</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>Account commitment</span>
                <span className="font-mono text-gray-400" title={proof.accountCommitmentHex}>
                  0x{proof.accountCommitmentHex.slice(0, 8)}…{proof.accountCommitmentHex.slice(-6)}
                </span>
              </div>
              <div className="text-green-500 pt-1">✓ Proof generated — ready to submit</div>
            </div>
          )}
        </div>
      </div>

      {/* Step 4: Submit */}
      <div className={`border rounded-lg overflow-hidden transition-colors ${isDone ? "border-green-800" : "border-gray-800"}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-600 w-5">04</span>
            <span className="text-sm font-semibold text-gray-200">Submit to Soroban</span>
          </div>
          <button
            onClick={submitProof}
            disabled={!hasProof || step === "submitting" || isDone}
            className="px-3 py-1.5 text-xs bg-green-900 hover:bg-green-800 border border-green-700 text-green-200 rounded transition-colors disabled:opacity-40"
          >
            {step === "submitting" ? "Submitting…" : isDone ? "Submitted ✓" : "Submit On-Chain"}
          </button>
        </div>
        <div className="px-5 py-4">
          {!isDone ? (
            <p className="text-gray-700 text-xs">
              Soroban contract re-verifies the proof and records the result. Anyone can read it.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="text-green-400 text-xs">✓ Verified and recorded on Stellar testnet</div>
              <a
                href="/verify"
                className="inline-flex items-center gap-2 text-xs text-white bg-green-900 hover:bg-green-800 border border-green-700 rounded px-3 py-2 transition-colors"
              >
                View public result →
              </a>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="border border-red-900 bg-red-950/50 rounded-lg px-5 py-4 text-red-400 text-xs break-all">
          <span className="font-semibold text-red-300">Error: </span>{error}
        </div>
      )}
    </div>
  );
}
