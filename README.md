# Veritas — Zero-Knowledge Proof of Solvency for Stellar

> Prove your reserves cover what you owe — without showing what's in them.

---

## The problem

Issuers of stablecoins and RWA-backed assets on Stellar face a trust gap that no current tool closes well.

On one side: periodic, full-disclosure attestations. BDO or Deloitte publishes a report. The issuer's entire treasury is disclosed, once a quarter, sometimes once a month. That report is trusted because a named auditing firm signed it — but it's stale the moment it's published, and re-publishing the full treasury every time a depositor gets nervous is both expensive and a competitive intelligence leak.

On the other side: nothing. Between attestations, if someone asks "are you solvent right now?" the honest answer from most issuers is "wait for the next report."

**Veritas is the gap-filler.** An issuer runs a zero-knowledge proof on their current reserve balances and posts the result on-chain. Anyone — a depositor, an auditor, a regulator, a journalist — can verify the claim in seconds without seeing a single balance or account address. The issuer proves the math; the verifier checks it; no treasury is disclosed.

This does not replace full attestation. It complements it: continuous assurance *between* the disclosures that already happen.

---

## Why Stellar, and why now

Stellar hosts a significant and growing amount of live stablecoin and RWA issuance:

- **Circle USDC / EURC** — issued natively on Stellar at the SAC level
- **Franklin Templeton BENJI** — tokenized US Treasury fund, live on Stellar mainnet
- **Figure YLDS** — yield-bearing stablecoin
- **MGUSD** — launched June 2026 by Bridge (built on M0's infrastructure), explicitly framed as a "GENIUS Act-ready" regulated stablecoin

Stellar's combined RWA and stablecoin value reached **$3.35B** as of June 2026. For every one of these issuers, reserve disclosure is a live compliance question — not a future concern. MGUSD in particular launched into an environment where the GENIUS Act is establishing reserve attestation requirements for regulated stablecoin issuers. The category of buyer Veritas targets is real, named, and operating today.

*None of the issuers named above have adopted, endorsed, or expressed interest in this project. They are cited to establish that the buyer category exists and is active, not to imply any relationship.*

---

## What the ZK proof actually does

The circuit proves a single predicate:

```
sum(reserve_balances) >= liabilities
```

Three outputs come out of a verification:

| Output | Visibility | Notes |
|---|---|---|
| `solvent: bool` | Public | The only thing the verifier learns about the reserves |
| `liabilities: u64` | Public | Already published by issuers as a matter of course |
| `account_commitment: Field` | Public | Pedersen hash of the reserve account pubkeys — binds the proof to specific accounts without revealing them |

Everything else stays private:

| Input | Visibility |
|---|---|
| Individual reserve balances | **Private** — never leaves the issuer's machine |
| Reserve account addresses | **Private** — committed to via hash, never revealed |
| Total reserve sum | **Private** — the circuit proves a comparison, not the value |
| Number of accounts | **Semi-private** — leaks via the circuit's fixed array size (N=4); documented limitation |

The cryptographic system used is **UltraHonk** (a variant of the PLONK proving system) via the Barretenberg backend. UltraHonk is a zk-SNARK: the proof is succinct (14,592 bytes regardless of input size), non-interactive (the prover doesn't need to be online when the verifier checks), and zero-knowledge (the verifier learns nothing beyond what the proof asserts).

---

## Architecture

```
Issuer's machine (private)                    Public / On-chain
─────────────────────────────────             ─────────────────────────────
                                              
  Reserve accounts (Stellar testnet)          
    │                                         
    ▼                                         
  Horizon API ──► live XLM balances           
    │               (in stroops)              
    │                                         
    ├── reserve_balances [private]            
    └── account_pubkeys  [private]            
            │                                 
            ▼                                 
    Noir circuit (main.nr)                    
    ┌─────────────────────┐                   
    │ sum(balances)       │                   
    │   >= liabilities?   │──► solvent: bool ──────────────────────────────►
    │                     │                                                  
    │ pedersen(pubkeys)   │──► account_commitment: Field ──────────────────►
    └─────────────────────┘                                                  
            │                       liabilities: u64 ──────────────────────►
            ▼                                                                
    Barretenberg (UltraHonk)                            │
    ──► 14,592-byte proof                               ▼
            │                                  Soroban verifier contract
            │                                  ┌──────────────────────┐
            └──────────────────────────────────► verify(proof, inputs) │
                                               │   → store record      │
                                               └──────────────────────┘
                                                          │
                                                          ▼
                                               Public Verify page
                                               ┌──────────────────────┐
                                               │ SOLVENT ✓            │
                                               │ Liabilities: 30k XLM │
                                               │ Ledger: 3,326,827    │
                                               │ Commitment: 0f4dc3…  │
                                               │ Accounts revealed? No│
                                               └──────────────────────┘
```

Two UIs, kept deliberately separate:

- **`/issuer`** — internal tool. The issuer sees their own balances (fine — it's their data), the local solvency prediction, and the proof generation flow. This page should never be recorded in a public demo.
- **`/verify`** — public. Shows only the on-chain result: verdict, liabilities, ledger number, account commitment. Has a History tab (last 20 proofs) and a Circuit tab (the actual Noir source that was proven).

---

## What's real and what's simplified

| Component | Status | Notes |
|---|---|---|
| Reserve accounts | **Real, self-controlled** | 4 Stellar testnet keypairs funded with real testnet XLM. Balances inspectable on Stellar Expert. The population is us, not an organic third-party issuer — stated plainly. |
| Balance reads | **Real** | Live via Horizon testnet API. Not hardcoded. |
| ZK circuit | **Real** | Actual Noir circuit, actual SNARK, actual `sum >= liabilities` predicate. |
| Proof generation | **Real** | Barretenberg v0.87.0, UltraHonk, keccak oracle hash. |
| On-chain verification | **Real** | Soroban smart contract on Stellar testnet re-verifies the proof and records the result. The contract stores the VK permanently — it cannot be swapped out after deployment. |
| Account commitment | **Real** | Pedersen hash of reserve account pubkeys is a public circuit output. Each proof is cryptographically bound to a specific set of accounts. |
| Proof history | **Real** | The Soroban contract stores the last 20 verification records. The public verify page shows a timeline of past proofs. |
| Proof of account *control* | **Not proven** | The commitment proves the proof was generated with knowledge of these pubkeys. It does not prove the issuer holds the private keys for those accounts. A production version would add Ed25519 signature verification inside the circuit. See Roadmap. |
| Continuous / live monitoring | **Not built** | The MVP generates one snapshot proof per run. Automation is a roadmap item. |
| Oracle-attested balance reads | **Not built** | The issuer supplies the balances. A production version would use a TEE or oracle to attest that the values were read from chain rather than fabricated. |
| Multi-asset support | **Not built** | XLM only, in stroops (Stellar's native unit). |
| Real-world issuer integration | **Not built** | This is a protocol and demo. |

---

## Circuit design

```
circuits/solvency_proof/src/main.nr
```

```noir
global NUM_RESERVE_ACCOUNTS: u32 = 4;

fn main(
    reserve_balances: [u64; NUM_RESERVE_ACCOUNTS],   // private
    account_fields:   [Field; NUM_RESERVE_ACCOUNTS], // private
    liabilities:      pub u64,                       // public
) -> pub (bool, Field) {
    let total    = sum_balances(reserve_balances);
    let solvent  = total >= liabilities;
    let account_commitment = std::hash::pedersen_hash(account_fields);
    (solvent, account_commitment)
}
```

Every design decision here is a choice, not an accident:

**`u64` for balances and liabilities, not `Field`**
Noir's `Field` type is a BN254 scalar field element. It has no native ordering — `>=` doesn't exist on Field. Using `Field` would require a range-proof gadget to implement comparison, adding complexity and constraints. `u64` has safe, native `>=` and comfortably covers any realistic XLM reserve total in stroops (`u64` max ≈ 1.8×10¹⁹; total XLM supply × 10⁷ ≈ 5×10¹⁵).

**Stroops, not lumens**
Horizon returns balances as decimal strings ("10000.0000000"). Converting to stroops (multiply by 10,000,000) and working in integers avoids floating-point rounding entirely. The most common silent bug in Stellar integrations is mixing up lumens and stroops — the circuit and all tooling are stroop-only.

**Overflow is a panic, not a wrap**
In Noir, `u64` addition is checked. An overflowing sum fails at witness generation rather than wrapping silently. This means a malicious prover cannot construct a sum that wraps around to appear solvent. The safe default — never change to wrapping arithmetic.

**`N = 4` fixed at compile time**
The number of reserve accounts is baked into the circuit as a `global`. This leaks the account count (anyone inspecting the circuit can see `N = 4`). A production version would use a Merkle-sum tree so the circuit is parameterised over a commitment root rather than a fixed-length array — but that's substantially more complex and out of scope. The limitation is documented, not hidden.

**`liabilities` is public**
Issuers already publish total outstanding supply as a matter of course (it's on their website, in their attestation reports, often on-chain). Making it a public input is honest — it's not a privacy concession.

**Account commitment**
Each reserve account's Ed25519 public key is decoded from the Stellar address, reduced modulo the BN254 scalar field, and hashed via Pedersen inside the circuit. The resulting `Field` element is a public output of the proof. This binds the proof to a specific set of accounts: changing any account key produces a different commitment, and a verifier can check the commitment against the issuer's publicly declared account list. This does not prove the issuer controls those accounts (no signature check), but it proves the proof was generated with knowledge of those specific pubkeys. Proof of control is a roadmap item requiring per-account Ed25519 signature verification inside the circuit.

**6 tests covering the full predicate boundary**
- Solvent when sum > liabilities
- Insolvent when sum < liabilities
- Exact boundary (sum == liabilities → solvent, because `>=`)
- Zero reserves against non-zero liabilities → insolvent
- Commitment is deterministic (same inputs → same commitment)
- Different accounts produce different commitments (commitment is injective in practice)

---

## Public inputs layout

The proof produces 96 bytes of public inputs (3 × 32-byte BN254 field elements, big-endian):

```
Bytes  0–31   liabilities   — u64 in the low 8 bytes (bytes 24–31), rest are zero
Bytes 32–63   solvent       — 0 or 1 in the last byte (byte 63), rest are zero
Bytes 64–95   account_commitment — full 32-byte Pedersen hash output
```

The Soroban contract parses all three directly from the proof's public inputs. The caller cannot pass a misleading `liabilities` figure or claim `solvent=true` independently of what the proof actually asserts — they come from the same bytes the verifier uses to verify.

---

## Soroban verifier contract

```
contracts/veritas-verifier/src/lib.rs
```

**Deployed**: `CCXIL7XVY6JQV2VKCLNGWI5CDVBELE3DZZQUS4L3FYNY5RNNCVJF76QZ` ([Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCXIL7XVY6JQV2VKCLNGWI5CDVBELE3DZZQUS4L3FYNY5RNNCVJF76QZ))

The contract uses `ultrahonk_soroban_verifier` from [NethermindEth/rs-soroban-ultrahonk](https://github.com/NethermindEth/rs-soroban-ultrahonk) — a Rust/Soroban port of the UltraHonk verifier.

**Functions:**

| Function | Description |
|---|---|
| `__constructor(vk_bytes)` | Stores the circuit's verification key permanently. Can only be called once. The VK commits to the circuit logic — a different circuit requires a new contract. |
| `verify_and_record(public_inputs, proof_bytes)` | Verifies the proof against the stored VK. If valid, stores a `VerificationRecord` and appends it to the history. Fails with `VerificationFailed` if the proof is invalid. |
| `last_check()` | Returns the most recent `VerificationRecord`. |
| `history()` | Returns all stored records (up to 20), oldest first. |
| `vk_bytes()` | Returns the stored verification key for independent auditability. |

**`VerificationRecord`:**
```rust
pub struct VerificationRecord {
    pub liabilities:        u64,       // stroops
    pub ledger:             u32,       // Stellar ledger sequence number
    pub solvent:            bool,
    pub account_commitment: BytesN<32>, // Pedersen hash of account pubkeys
}
```

The verification key is immutable after deployment. If the circuit changes, a new contract must be deployed with the new VK. This means the contract's behavior is permanently auditable: anyone can read `vk_bytes()`, recompute the VK from the circuit source in this repo, and confirm they match.

---

## Repository layout

```
veritas/
│
├── circuits/
│   └── solvency_proof/
│       ├── Nargo.toml          # Noir package definition
│       ├── Prover.toml         # Witness inputs (generated by read_balances.py, gitignored)
│       └── src/
│           └── main.nr         # The ZK circuit — the core of the project
│
├── contracts/
│   └── veritas-verifier/
│       ├── Cargo.toml          # Depends on soroban-sdk + ultrahonk_soroban_verifier
│       └── src/
│           └── lib.rs          # On-chain verifier: VK storage, proof verification, history
│
├── frontend/
│   ├── app/
│   │   ├── page.tsx            # Homepage / landing
│   │   ├── issuer/page.tsx     # Issuer dashboard (private — generate + submit proofs)
│   │   ├── verify/page.tsx     # Public verifier (verdict, history, circuit source viewer)
│   │   └── api/
│   │       ├── balances/       # GET: live XLM balances from Horizon
│   │       ├── generate-proof/ # POST: runs nargo execute + bb prove, returns proof hex
│   │       ├── submit-proof/   # POST: calls verify_and_record on Soroban
│   │       ├── last-check/     # GET: calls last_check() on contract
│   │       ├── history/        # GET: calls history() on contract
│   │       └── circuit-source/ # GET: serves main.nr source for the circuit viewer tab
│   └── lib/
│       ├── constants.ts        # RESERVE_ACCOUNTS, contract ID, STROOPS_PER_XLM
│       └── horizon.ts          # Live balance reads from Horizon testnet
│
└── scripts/
    ├── read_balances.py        # Reads live Horizon balances, decodes pubkeys, writes Prover.toml
    ├── generate_proof.sh       # End-to-end CLI: read_balances → nargo execute → bb prove → bb verify
    └── deploy_contract.sh      # Builds WASM, deploys contract with VK as constructor arg
```

---

## Running locally

### Prerequisites

| Tool | Version | Install |
|---|---|---|
| Nargo (Noir) | 1.0.0-beta.9 | `noirup -v 1.0.0-beta.9` |
| Barretenberg | 0.87.0 | `bbup -v 0.87.0` |
| Stellar CLI | 25+ | `cargo install stellar-cli` |
| Rust | 1.84+ | `rustup` (needs `wasm32v1-none` target) |
| Node.js | 20+ | `nvm install 20` |
| Python | 3.9+ | for `read_balances.py` |

Add the `wasm32v1-none` target (required by soroban-sdk 26+):
```bash
rustup target add wasm32v1-none
```

### 1. Test the circuit

```bash
cd circuits/solvency_proof
nargo test
# 6 tests pass
```

### 2. Generate a proof (reads live Horizon balances)

```bash
# Solvent case — liabilities (30k XLM) < reserves (~40k XLM)
./scripts/generate_proof.sh 30000

# Insolvent case — liabilities (50k XLM) > reserves (~40k XLM)
./scripts/generate_proof.sh 50000
```

This script: reads live balances → decodes account pubkeys → writes `Prover.toml` → runs `nargo execute` → runs `bb prove` → verifies locally.

### 3. Deploy the Soroban verifier (or use the existing contract)

The existing deployed contract is already initialised with the current circuit's verification key:

```
CCXIL7XVY6JQV2VKCLNGWI5CDVBELE3DZZQUS4L3FYNY5RNNCVJF76QZ
```

To redeploy (e.g., after changing the circuit):
```bash
./scripts/deploy_contract.sh
# Builds WASM, deploys, passes VK as constructor arg, writes frontend/.env.local
```

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
# http://localhost:3000
```

The frontend connects to the Stellar testnet contract defined in `.env.local`. If you redeployed, the script already updated this file.

---

## Proof pipeline in detail

```
read_balances.py
  └── GET /accounts/{addr} from Horizon (for each reserve account)
  └── decode Stellar G-address → 32-byte Ed25519 pubkey → BN254 Field (mod BN254_R)
  └── write Prover.toml with reserve_balances[], account_fields[], liabilities

nargo execute
  └── reads Prover.toml, solves the circuit witness
  └── outputs target/solvency_proof.gz (witness)
  └── circuit outputs: (solvent: bool, account_commitment: Field)

bb prove -s ultra_honk --oracle_hash keccak
  └── reads circuit JSON + witness gz
  └── outputs target/proof          (14,592 bytes)
  └── outputs target/public_inputs  (96 bytes: liabilities || solvent || commitment)
  └── outputs target/vk             (1,760 bytes — verification key for this circuit)

stellar contract invoke verify_and_record
  └── passes public_inputs (96 bytes) and proof_bytes (14,592 bytes) as binary files
  └── Soroban contract:
        1. checks proof_bytes.len() == PROOF_BYTES (14,592)
        2. parses public_inputs: liabilities (bytes 24-31), solvent (byte 63), commitment (bytes 64-95)
        3. loads stored VK
        4. calls UltraHonkVerifier::verify(proof, public_inputs)
        5. if valid: stores VerificationRecord, appends to history
        6. returns VerificationRecord
```

---

## Known limitations and roadmap

**1. No proof of account control**

The biggest trust gap. The circuit proves that the sum of *supplied* balances meets the liabilities threshold. It does not prove the issuer controls the accounts those balances came from. The account commitment binds the proof to specific account pubkeys, but a prover could use pubkeys for accounts they don't control.

A production fix: include an Ed25519 signature per account inside the circuit. The issuer signs a known challenge string with each reserve account's private key; the circuit verifies all signatures. This requires an Ed25519 gadget in Noir — the standard library doesn't include one as of 1.0.0-beta.9, but community implementations exist. The commitment mechanism in the current build is a meaningful step toward this — it's the same structure a signature proof would slot into.

**2. Fixed account count leaks N**

`N = 4` is visible in the circuit definition. A Merkle-sum tree approach would allow the circuit to commit to a variable-length set of accounts without revealing the count. This is the standard construction for large-scale proof-of-reserves (Binance, OKX) but adds significant circuit complexity.

**3. No oracle attestation of balance reads**

The issuer runs `read_balances.py` themselves. A production version would use a Trusted Execution Environment (TEE) or an oracle network to attest that the balance values were read from the Stellar network rather than fabricated. Without this, the proof only says "someone knows balances summing to this amount" — not "these balances actually exist on-chain."

**4. Snapshot, not continuous**

Each proof is a point-in-time snapshot. Automating the pipeline (cron job → generate proof → submit) would give continuous, time-stamped assurance. The history feature in the contract is designed to support this: it stores up to 20 records with ledger timestamps.

**5. XLM only**

Stellar issuers hold reserves in USDC, EURC, tokenized Treasuries, and other assets. A production version would need a multi-asset circuit: separate balance arrays per asset class, with each denominated in a common unit. The current architecture (one `u64` array) extends naturally to this.

---

## Security properties

**What a passing proof guarantees:**
- There exists a set of balances (committed via `account_commitment`) whose sum is ≥ `liabilities`
- This was true at the time the witness was generated
- The Soroban contract independently re-verified the proof — the issuer couldn't submit a false result without a valid proof

**What it does not guarantee:**
- That the issuer controls the accounts in the commitment
- That the balances haven't changed since the proof was generated
- That the balances were read from chain rather than fabricated
- That the circuit input matches the issuer's actual full reserve position

State these clearly to any user of this system. The value proposition is narrower than a full audit but much more frequent and verifiable by anyone.

---

## Stack

| Layer | Technology |
|---|---|
| ZK circuit | Noir 1.0.0-beta.9 |
| Proving scheme | UltraHonk (Barretenberg v0.87.0, keccak oracle hash) |
| On-chain verifier | Soroban smart contract, Rust, `wasm32v1-none` |
| Verifier library | `ultrahonk_soroban_verifier` (NethermindEth/rs-soroban-ultrahonk) |
| Chain | Stellar testnet |
| Balance reads | Horizon testnet API |
| Frontend | Next.js 16 · TypeScript · Tailwind CSS |
| API layer | Next.js API routes (no separate server) |
