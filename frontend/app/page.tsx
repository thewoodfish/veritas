export default function Home() {
  return (
    <div className="flex flex-col gap-14 py-12">

      {/* Hero */}
      <div className="space-y-6">
        <div className="inline-flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-widest">
          <span className="w-4 h-px bg-indigo-600 inline-block" />
          Stellar Hacks: Real-World ZK
        </div>

        <div>
          <h1 className="text-6xl font-bold text-white tracking-widest mb-4">VERITAS</h1>
          <p className="text-gray-300 text-lg leading-relaxed">
            Prove your reserves cover what you owe —
            <br />
            <span className="text-white font-semibold">without showing what&apos;s in them.</span>
          </p>
        </div>

        {/* Predicate display */}
        <div className="border border-gray-800 bg-gray-900 rounded-lg px-5 py-4 text-sm">
          <div className="text-gray-600 text-xs mb-2 uppercase tracking-wider">ZK circuit proves</div>
          <code className="text-indigo-300 text-base">
            sum(<span className="text-amber-400">reserve_balances</span>)
            {" "}&ge;{" "}
            <span className="text-white">liabilities</span>
          </code>
          <div className="mt-3 flex gap-4 text-xs">
            <span>
              <span className="text-amber-400">■</span>
              <span className="text-gray-500 ml-1.5">private — never revealed</span>
            </span>
            <span>
              <span className="text-white">■</span>
              <span className="text-gray-500 ml-1.5">public input</span>
            </span>
          </div>
        </div>
      </div>

      {/* Two entry points */}
      <div className="grid grid-cols-2 gap-4">
        <a
          href="/issuer"
          className="block p-5 border border-gray-800 rounded-lg hover:border-amber-800 hover:bg-amber-950/10 transition-all group"
        >
          <div className="text-xs text-amber-600 font-semibold uppercase tracking-widest mb-3">
            Private · Issuer Only
          </div>
          <div className="text-white font-semibold mb-1.5 group-hover:text-amber-200 transition-colors">
            Issuer Dashboard →
          </div>
          <div className="text-gray-600 text-xs leading-relaxed">
            Read live reserves, generate ZK proof, submit to Soroban.
          </div>
        </a>

        <a
          href="/verify"
          className="block p-5 border border-gray-800 rounded-lg hover:border-green-800 hover:bg-green-950/10 transition-all group"
        >
          <div className="text-xs text-green-700 font-semibold uppercase tracking-widest mb-3">
            Public · Anyone
          </div>
          <div className="text-white font-semibold mb-1.5 group-hover:text-green-300 transition-colors">
            Verify Solvency →
          </div>
          <div className="text-gray-600 text-xs leading-relaxed">
            Read on-chain verdict. No balances. No addresses. Just the proof.
          </div>
        </a>
      </div>

      {/* Stack */}
      <div className="space-y-2">
        <div className="text-xs text-gray-700 uppercase tracking-widest mb-3">Stack</div>
        {[
          ["Circuit", "Noir · UltraHonk · Barretenberg v0.87.0"],
          ["On-chain verifier", "Soroban smart contract · Stellar testnet"],
          ["Balance reads", "Horizon API · live testnet XLM"],
          ["Privacy", "Balances + addresses stay local, always"],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between text-xs py-2 border-b border-gray-900">
            <span className="text-gray-600">{label}</span>
            <span className="text-gray-400">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
