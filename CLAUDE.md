# CLAUDE.md — Veritas (working name: Proof-of-Solvency for Stellar)

Read this fully before writing any code. This file is the single source of truth for scope, architecture, and sequencing. If anything in a chat request conflicts with this file, flag the conflict explicitly rather than silently picking one side.

---

## 0. What this is, in one breath

An issuer of an RWA-backed or stablecoin-style asset on Stellar proves, in zero knowledge, that **their reserve holdings cover their stated liabilities** — without revealing which accounts they hold, how many, or the individual balances. The proof is verified on-chain by a Soroban contract. Anyone — depositor, auditor, judge — can verify the claim without trusting the issuer's word and without seeing the treasury.

**One-liner**: Prove your reserves cover what you owe — without showing what's in them.

**The pitch, precisely (this is the version to use in the README and demo, not a looser paraphrase)**: this does not replace the periodic, full-disclosure attestation issuers already do (e.g. BDO/Deloitte-style reports). It fills the gap *between* audits. Real stablecoin/RWA issuers currently prove solvency in two ways: (1) full attestations published periodically (quarterly, sometimes monthly), or (2) nothing, between those publications. Veritas gives an issuer a third option for that gap: a continuous, on-demand, cryptographic solvency check, verifiable by anyone, without re-disclosing the full treasury every time someone wants reassurance. Frame this as complementary to existing attestation practice, not as "issuers should disclose less." The market trend among real issuers (per research conducted June 2026) is toward *more* transparency, not less — Tether's attestations, for instance, already report total assets against liabilities with a stated buffer. Fighting that trend with a "trust us, disclose less" pitch is weaker and less honest than positioning this as continuous assurance between full disclosures.

**Real-world grounding (cite in pitch/README, not as an endorsement or claim of adoption — we have no relationship with these issuers)**: Stellar hosts live, named stablecoin and RWA issuance — Circle's USDC and EURC (SAC-level), Figure's YLDS (yield-bearing), and MGUSD (launched June 2, 2026, issued by Bridge, built on M0's mint/burn infrastructure, explicitly framed as a "GENIUS Act-ready" regulated issuer) — plus tokenized Treasury products like Franklin Templeton's BENJI fund. Stellar's RWA/stablecoin value reached $3.35B as of June 24, 2026. MGUSD specifically is a strong named example for the pitch: it's brand new, explicitly regulated, and reserve disclosure is already a live compliance question for it under GENIUS Act framing — not a hypothetical future concern. Do not claim MGUSD, Bridge, or any named issuer has expressed interest in or adopted this — they haven't. Naming them establishes the category of buyer is real and current, nothing more.

**Built for**: Stellar Hacks: Real-World ZK (DoraHacks x onlyhacks). Deadline: June 29, 12:00 PST. Submission needs: open-source repo, honest README, 2–3 min demo video, ZK genuinely load-bearing (not just mentioned), Stellar testnet/mainnet interaction.

**Optimization target**: prize money via a small, real, honestly-scoped, working demo — not an ambitious half-finished one. The hackathon brief explicitly says the interesting part is the gap between raw ZK primitives and a finished application; lean into that, don't just wire up a template.

**Note on prior work**: this project reuses *patterns* from an earlier project (PRISM — Merkle membership, Noir/Barretenberg/UltraHonk pipeline, Soroban verifier integration), but PRISM's actual codebase is lost and unrecoverable. Do not search for, reference, or attempt to import from a PRISM repo — it doesn't exist anymore. Build everything in this repo from scratch, informed by the patterns described in this file, not from old files.

---

## 1. The core privacy claim (read twice — this is what must not be undermined)

**Private inputs** (never leave the issuer's machine, never appear in the proof, never logged):
- The list of reserve account addresses
- The individual balance of each reserve account
- The number of reserve accounts (if you can avoid leaking even this, do — see §5 circuit notes)

**Public inputs** (openly stated, this is fine and normal — issuers already publish supply figures):
- `liabilities`: total tokens/value outstanding that must be covered
- `circuit_id` / verifier metadata

**Public output**:
- `solvent: bool` — true if sum(private balances) >= liabilities, false otherwise. Nothing else.

**The thing that would silently break this claim** (check before every commit that touches the proof or frontend):
- If the frontend ever displays, logs, or transmits the actual sum or individual balances anywhere outside the local proof-generation step — even in a debug console — the privacy claim is gone in practice even if the circuit is cryptographically correct. Treat "print the computed sum to console for debugging" as something that must never ship, not even temporarily, because demo recordings get reused.
- If the "upload reserves" step and the "publish proof" step are merged into one UI action with no visible separation, a judge can reasonably ask "how do I know the proof corresponds to real reserves and not made-up numbers" — see §2, this is answered by honesty in the README, not by overclaiming an attestation guarantee we don't have.
- Do not claim this proves the issuer *actually controls* the reserve accounts in some legally binding way. It proves a sum predicate over inputs the issuer supplied. State this limitation plainly. See the real/simplified table below.

---

## 2. What's real and what's simplified (README must say this; code must match)

The hackathon explicitly rewards honesty over polish. Keep this table accurate as the build progresses — update it the same session something changes.

| Component | Status | Notes |
|---|---|---|
| Reserve accounts | **Real, self-controlled** | We control real Stellar testnet keypairs and fund them with real testnet XLM. Balances are real, on-chain, inspectable on Stellar Expert. The *population* is us, not an organic third-party issuer — say so. |
| Balance reading | **Real** | Read live via Horizon or Soroban RPC, not hardcoded. |
| Sum/threshold circuit | **Real** | Actual Noir circuit, actually proves `sum >= liabilities`, actually a zk-SNARK. |
| Proof generation (UltraHonk) | **Real** | Via Barretenberg, same pipeline validated in our prior PRISM build. |
| On-chain verification (Soroban) | **Real** | Via the UltraHonk Soroban verifier pattern (adapted from `rs-soroban-ultrahonk` / `indextree/ultrahonk_soroban_contract`). |
| Proof of *control* of reserve accounts | **Not proven** | The circuit proves a sum predicate over supplied balances. It does not cryptographically prove the issuer is the legitimate controller of those specific accounts beyond what's visible on-chain. State this as a known limitation / future work (e.g., signature-based ownership proof per account). |
| Continuous/live solvency monitoring | **Not built** | MVP produces one snapshot proof per run. Roadmap item. |
| Real-world issuer adoption | **Not built** | This is a protocol/demo, not a live integration with an actual RWA issuer. Be plain about this. |
| Named issuers (MGUSD, USDC, BENJI, etc.) in pitch/README | **Illustrative only** | Used to establish that the buyer category (Stellar stablecoin/RWA issuers) is real and current. Do not imply any named issuer has adopted, endorsed, or expressed interest in this project. |
| Multi-asset support | **Not built** | XLM only for MVP. |

---

## 3. Architecture

```
Issuer Dashboard (frontend)
        │
        ▼
Read reserve account balances (Horizon/RPC, testnet)
        │
        ▼
Local computation: sum(balances), compare to liabilities (stays local)
        │
        ▼
Noir witness generation (private: balances; public: liabilities)
        │
        ▼
UltraHonk proof generation (Barretenberg)
        │
        ▼
Proof package (proof + public inputs only — no balances, no addresses)
        │
        ▼
Soroban Verifier Contract (testnet)
        │
        ▼
Verify(proof, public_inputs) -> bool
        │
        ▼
Public Verify Page — anyone checks the on-chain result
```

Two UIs, kept visibly separate (do not merge into one flow):
1. **Issuer Dashboard** — internal tool. Enter/select reserve accounts, see locally-computed sum (for the issuer's own eyes only, this is fine — it's their own data), generate proof, submit to Soroban.
2. **Public Verify Page** — what a depositor/judge sees. Takes a proof reference (e.g., a transaction hash or issuer ID), calls the Soroban contract, displays only `Solvent: ✅/❌`, timestamp, and liabilities figure. Never displays anything from the private side.

---

## 4. Tech stack (reuse PRISM's validated stack, do not re-litigate choices)

- **Circuit**: Noir
- **Proving backend**: Barretenberg, UltraHonk
- **On-chain verifier**: Soroban (Rust), adapted from `rs-soroban-ultrahonk` / `indextree/ultrahonk_soroban_contract`
- **Chain interaction**: Stellar testnet, Horizon API or Soroban RPC for balance reads
- **Backend**: Rust (Axum if an API layer is needed at all — keep this thin, most logic can live client-side + circuit-side)
- **Frontend**: Next.js + TypeScript + Tailwind, two routes (`/issuer`, `/verify`)

Do not introduce a database, queue, or persistent backend service unless a specific blocker requires it. This MVP can run almost entirely as: frontend → local proof gen (WASM or CLI invocation) → submit to chain → read from chain. Adding infra is time spent not building the circuit.

---

## 5. Circuit design notes and embedded skeleton

The full circuit skeleton is embedded below. **First action in Phase 2**: create the directory structure and write out each block exactly as given to the indicated path, then run `nargo test` from inside `circuits/solvency_proof/` to confirm it compiles and the four tests pass, before changing anything.

```
circuits/solvency_proof/
├── Nargo.toml
├── Prover.toml
└── src/
    └── main.nr
```

---

### File: `circuits/solvency_proof/Nargo.toml`

```toml
[package]
name = "solvency_proof"
type = "bin"
authors = [""]
compiler_version = ">=0.34.0"

[dependencies]
```

---

### File: `circuits/solvency_proof/Prover.toml`

```toml
# Example Prover.toml — replace with real testnet balances before generating the actual proof.
# Units: stroops (1 XLM = 10,000,000 stroops). Do not mix up lumens and stroops —
# this is the single most likely silent-bug source per CLAUDE.md's circuit notes.

reserve_balances = ["300000000000", "250000000000", "100000000000", "50000000000"]
liabilities = "500000000000"
```

---

### File: `circuits/solvency_proof/src/main.nr`

```rust
// solvency_proof/src/main.nr
//
// Proves: sum(reserve_balances) >= liabilities
// without revealing the individual reserve_balances or their sum.
//
// Design decisions (see CLAUDE.md for full rationale):
// - N (number of reserve accounts) is fixed at compile time for the MVP.
//   This is a known simplification: it leaks N publicly (anyone can see
//   the array length in the circuit definition), even though the values
//   inside it stay private. A production version would use a Merkle-sum
//   structure to avoid leaking N. Documented as a roadmap item, not solved
//   here.
// - Balances and liabilities are represented in stroops (1 XLM = 10_000_000
//   stroops) as u64, not Field, because Field has no native ordering and
//   we need a safe `>=` comparison. u64 comfortably covers realistic
//   reserve totals without overflow (max u64 ~1.8e19, far above any XLM
//   supply in stroops).
// - liabilities is public: issuers already publish total supply/outstanding
//   figures as a matter of course, so making this public is an honest
//   reflection of normal practice, not a privacy concession. Only the
//   reserve composition is private.
// - The output `solvent` is the only thing the verifier learns beyond
//   `liabilities` itself.

global NUM_RESERVE_ACCOUNTS: u32 = 4;

fn main(
    reserve_balances: [u64; NUM_RESERVE_ACCOUNTS], // private: individual balances, in stroops
    liabilities: pub u64,                          // public: total liabilities, in stroops
) -> pub bool {
    let total = sum_balances(reserve_balances);

    // Constrain that the computed total does not silently overflow in a way
    // that would let a malicious prover claim solvency falsely. u64 addition
    // in Noir is checked (panics on overflow at witness generation), so an
    // overflowing sum simply fails to produce a witness rather than wrapping
    // silently. This is the safe default — do not change to wrapping
    // arithmetic to "fix" an overflow error; investigate why the sum is
    // overflowing instead (almost certainly a units mistake, e.g. lumens vs
    // stroops).

    let solvent = total >= liabilities;

    solvent
}

fn sum_balances(balances: [u64; NUM_RESERVE_ACCOUNTS]) -> u64 {
    let mut total: u64 = 0;
    for i in 0..NUM_RESERVE_ACCOUNTS {
        total += balances[i];
    }
    total
}

#[test]
fn test_solvent_when_sum_exceeds_liabilities() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [30_000_0000000, 25_000_0000000, 10_000_0000000, 5_000_0000000];
    // sum = 70,000 XLM in stroops
    let liabilities: u64 = 50_000_0000000; // 50,000 XLM in stroops
    let result = main(balances, liabilities);
    assert(result == true);
}

#[test]
fn test_insolvent_when_sum_below_liabilities() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [10_000_0000000, 5_000_0000000, 1_000_0000000, 500_0000000];
    // sum = 16,500 XLM in stroops
    let liabilities: u64 = 50_000_0000000; // 50,000 XLM in stroops
    let result = main(balances, liabilities);
    assert(result == false);
}

#[test]
fn test_exact_boundary_is_solvent() {
    // sum exactly equal to liabilities should count as solvent (>=, not >)
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [25_000_0000000, 25_000_0000000, 0, 0];
    let liabilities: u64 = 50_000_0000000;
    let result = main(balances, liabilities);
    assert(result == true);
}

#[test]
fn test_zero_reserves_is_insolvent_against_nonzero_liabilities() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [0, 0, 0, 0];
    let liabilities: u64 = 1;
    let result = main(balances, liabilities);
    assert(result == false);
}
```

---

### Design decisions behind the skeleton (do not re-litigate without good reason)

- **u64, not Field**, for balances/liabilities/sum — Field has no native ordering in Noir, so `>=` needs an integer type. u64 (max ~1.8×10^19) comfortably covers any realistic XLM reserve total in stroops with no overflow risk.
- **Units are stroops** (1 XLM = 10,000,000 stroops), matching Stellar's native smallest unit. Every balance read from Horizon/RPC must be converted to stroops before being placed in `Prover.toml`. A units mix-up (lumens vs. stroops) is the most likely source of a silent, confusing bug — check this first if numbers look wrong by a factor of 10,000,000.
- **N = 4 reserve accounts**, fixed at compile time via a `global`. This leaks the account count publicly (the circuit's array length is visible), even though individual balances stay private. This is a real, documented limitation — do not present the demo as hiding N. A production version would need a Merkle-sum-tree or variable-length approach; out of scope for the MVP, say so in the README.
- **liabilities is public** — issuers already publish supply/outstanding figures; only reserve composition is private. Don't change this without updating §1 and the README to match.
- Four Noir tests already exist covering: solvent (sum > liabilities), insolvent (sum < liabilities), exact boundary (sum == liabilities, should be solvent since the check is `>=`), and zero-reserves-insolvent. Use these as the template for any additional test cases rather than writing ad hoc ones.

Do not add per-account minimum checks, diversification checks, or anything resembling multi-metric sprawl. One predicate, proven well, beats many predicates proven shakily.

---

## 6. Build phases (sequenced, with checkpoints)

**Phase 0 — Environment (now, ~1-2 hrs)**
- Confirm Noir, Barretenberg, Soroban CLI, Stellar testnet access all work end to end with a trivial "hello world" circuit + verifier deploy, before writing the real circuit. This de-risks tooling problems early rather than discovering them with 10 hours left.
- Checkpoint: a trivial Noir proof verifies successfully on a deployed Soroban contract on testnet.

**Phase 1 — Reserve accounts + balance reading (~2-3 hrs)**
- Create N=3-5 testnet keypairs, fund with testnet XLM in varied amounts.
- Write the balance-reading code (Horizon or RPC) that pulls real balances.
- Checkpoint: a script prints real, on-chain testnet balances for the chosen accounts.

**Phase 2 — Circuit + proof generation (~4-6 hrs, highest-risk phase)**
- The circuit skeleton is embedded in §5 below (Nargo.toml, src/main.nr, Prover.toml). First action: create `circuits/solvency_proof/` and `circuits/solvency_proof/src/`, write out those three files exactly as given, then run `nargo test` to confirm the skeleton compiles and the four tests pass before changing anything.
- Replace the placeholder values in `Prover.toml` with real balances read from the testnet accounts created in Phase 1, converted to stroops (1 XLM = 10,000,000 stroops — do not mix up lumens and stroops, this is the most likely silent-bug source here).
- Run `nargo execute` to generate the witness, then generate the actual UltraHonk proof via Barretenberg (`bb prove` or equivalent — confirm exact current CLI invocation, this changes between Barretenberg versions).
- Generate and verify the proof locally (off-chain) before touching Soroban.
- Checkpoint: a locally-generated proof verifies locally for both true and false cases (flip the liabilities figure or zero out a balance to produce the false case, same as the existing Noir tests do).

**Phase 3 — Soroban verifier deployment (~4-6 hrs)**
- Adapt the UltraHonk Soroban verifier contract to this circuit's verification key.
- Deploy to Stellar testnet.
- Checkpoint: the same proof from Phase 2 verifies on-chain via the deployed contract.

**Phase 4 — Frontend: Issuer Dashboard + Public Verify Page (~6-8 hrs)**
- Issuer Dashboard: select accounts, trigger proof generation, submit to chain.
- Public Verify Page: input a reference, call contract, display result only.
- Checkpoint: full flow works end-to-end through the UI, not just CLI scripts.

**Phase 5 — README, demo script, video (~4-6 hrs — do not shortchange this)**
- README must include the real/simplified table from §2, verbatim or updated to match final reality.
- Demo script: show solvent=true case, then show solvent=false case (e.g., by editing the liabilities figure or draining a test account) — a demo that only ever shows "yes" hasn't demonstrated the proof is doing real work. This is the same trap as PRISM's "only ever shows one wallet" risk — here it's "only ever shows one outcome."
- Record demo video.

Buffer: keep roughly 15-20% of remaining time unscheduled for the inevitable tooling/integration surprise, most likely to land in Phase 2 or Phase 3.

---

## 7. Things that would quietly break the project — checklist

- [ ] Demo only ever shows the "solvent: true" case → doesn't prove the predicate does real work. Must show both outcomes.
- [ ] Actual balances or sum appear anywhere in logs, console output, or the public verify page.
- [ ] README overclaims (e.g., implies legal proof of fund control, implies live/continuous monitoring, implies multi-asset support) beyond what's in §2's table.
- [ ] Circuit silently uses hardcoded/mock balances instead of the real testnet-read values, and this isn't caught before the demo recording.
- [ ] N (number of reserve accounts) is hardcoded in a way that's misrepresented as dynamic.
- [ ] Pitch/README/demo implies MGUSD, Bridge, Circle, Franklin Templeton, or any other named issuer has adopted, endorsed, or expressed interest in this project — they have not. Named issuers are illustrative context for why the buyer category is real, nothing more.

---

## 8. Open questions to resolve during the build, not after

- Exact `liabilities` figure for the demo — pick something concrete and round (e.g., 10,000 XLM) and decide the “false” demo case in advance (lower a balance vs. raise liabilities) so the recording is planned, not improvised.
- ~~Whether to expose `N` (account count) as public or try to obscure it~~ — decided: public, fixed at 4, documented as a limitation per §5.
- Naming — confirm no collision with existing Stellar Hacks projects before finalizing (PRISM's earlier naming collision is the cautionary example). "Veritas" is a placeholder; check it isn't taken.
