# Veritas — Proof of Solvency for Stellar

> Prove your reserves cover what you owe — without showing what's in them.

Built for **Stellar Hacks: Real-World ZK** (DoraHacks x onlyhacks, deadline June 29 2026).

---

## What it does

Issuers of RWA-backed or stablecoin-style assets on Stellar currently prove solvency in one of two ways: (1) full attestations published periodically (BDO/Deloitte-style), or (2) nothing, between those publications.

Veritas adds a third option for that gap: a continuous, on-demand, zero-knowledge solvency check, verifiable by anyone, without re-disclosing the full treasury every time someone wants reassurance. It is **complementary** to existing attestation practice, not a replacement.

**The claim**: `sum(reserve_balances) >= liabilities` — proven in zero knowledge.

- Private inputs (never leave the issuer's machine): reserve account addresses, individual balances, account count
- Public inputs: `liabilities` (total tokens/value outstanding — issuers already publish this)
- Public output: `solvent: bool` — nothing else

---

## What's real and what's simplified

| Component | Status | Notes |
|---|---|---|
| Reserve accounts | **Real, self-controlled** | 4 Stellar testnet keypairs, funded with real testnet XLM, balances inspectable on Stellar Expert. The *population* is us, not an organic third-party issuer. |
| Balance reading | **Real** | Read live via Horizon testnet API, not hardcoded. |
| Sum/threshold circuit | **Real** | Actual Noir circuit, proves `sum >= liabilities`, actual zk-SNARK. |
| Proof generation (UltraHonk) | **Real** | Via Barretenberg v0.87.0. |
| On-chain verification (Soroban) | **Real** | UltraHonk verifier contract deployed on Stellar testnet. |
| Proof of *control* of reserve accounts | **Not proven** | Circuit proves a sum predicate over supplied balances. It does not prove the issuer is the legitimate controller of those accounts. Known limitation; a production version would add per-account signature proofs. |
| Continuous/live solvency monitoring | **Not built** | MVP produces one snapshot proof per run. Roadmap item. |
| Real-world issuer adoption | **Not built** | Protocol demo, not a live integration. |
| Named issuers (MGUSD, USDC, etc.) | **Illustrative only** | Cited to show the buyer category is real. No endorsement or adoption implied. |
| Multi-asset support | **Not built** | XLM only, in stroops. |

---

## The market context

Stellar hosts live stablecoin and RWA issuance: Circle's USDC/EURC, Figure's YLDS, MGUSD (launched June 2 2026, by Bridge/M0, explicitly "GENIUS Act-ready"), Franklin Templeton's BENJI fund. Stellar's RWA/stablecoin value reached \$3.35B as of June 24 2026. Reserve disclosure is a live compliance question for these issuers — not a hypothetical.

*No named issuer has adopted, endorsed, or expressed interest in this project. They are cited only to show that the buyer category (Stellar stablecoin/RWA issuers who need solvency assurance between audit periods) is real and current.*

---

## Stack

- **Circuit**: Noir 1.0.0-beta.9 — `circuits/solvency_proof/src/main.nr`
- **Proving backend**: Barretenberg v0.87.0, UltraHonk, keccak oracle hash
- **On-chain verifier**: Soroban smart contract (Rust), using `ultrahonk_soroban_verifier` from [NethermindEth/rs-soroban-ultrahonk](https://github.com/NethermindEth/rs-soroban-ultrahonk)
- **Chain**: Stellar testnet (Horizon + Soroban RPC)
- **Frontend**: Next.js 16 + TypeScript + Tailwind, two routes (`/issuer`, `/verify`)
- **Backend**: Next.js API routes (no separate server)

**Deployed contract**: `CC6CKJKXEMUZ43G32LRRARCNDCYN22HFK3Z5A6WSU3AJQ3MSD3GT4CQP` (Stellar testnet)

---

## Circuit design

```noir
global NUM_RESERVE_ACCOUNTS: u32 = 4;

fn main(
    reserve_balances: [u64; NUM_RESERVE_ACCOUNTS], // private
    liabilities: pub u64,                          // public
) -> pub bool {
    sum_balances(reserve_balances) >= liabilities
}
```

- `u64` for balances and liabilities — Field has no native ordering in Noir, u64 has safe `>=`
- Units: **stroops** (1 XLM = 10,000,000 stroops), matching Stellar's native unit
- `N = 4` accounts fixed at compile time — known limitation, leaks account count, documented as such
- `liabilities` is public — issuers already publish supply/outstanding figures

---

## Demo script

**Solvent case** (total reserves 40,000 XLM, liabilities 30,000 XLM):
```bash
./scripts/generate_proof.sh 30000   # proves solvent=true
```

**Insolvent case** (total reserves 40,000 XLM, liabilities 50,000 XLM):
```bash
./scripts/generate_proof.sh 50000   # proves solvent=false
```

The demo must show BOTH outcomes to demonstrate the predicate does real work.

---

## Running locally

**Prerequisites**: Nargo 1.0.0-beta.9, Barretenberg v0.87.0, Stellar CLI 25+, Rust with `wasm32v1-none` target, Node.js 20+.

```bash
# 1. Run Noir circuit tests
cd circuits/solvency_proof && nargo test

# 2. Generate a solvency proof (reads live balances from Horizon)
./scripts/generate_proof.sh 30000

# 3. Deploy Soroban verifier (or use existing contract above)
./scripts/deploy_contract.sh

# 4. Start the frontend
cd frontend && npm install && npm run dev
# Open http://localhost:3000
```

---

## Known limitations / roadmap

1. **Account count leaks**: `N = 4` is visible in the circuit definition. A production version would use a Merkle-sum structure to hide N.
2. **No proof of account control**: the circuit proves a sum predicate over supplied balances — it doesn't prove the issuer controls those accounts. A production version would add per-account signature-based ownership proofs.
3. **Single snapshot**: MVP produces one proof per run. Continuous monitoring would require an automated pipeline.
4. **XLM only**: multi-asset support (USDC, EURC, tokenized Treasuries) is a roadmap item.
5. **Issuer-supplied inputs**: the issuer supplies the balances. A production version would use an oracle or TEE to attest that balances were read from chain, not fabricated.
