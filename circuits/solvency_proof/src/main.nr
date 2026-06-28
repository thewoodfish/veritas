// solvency_proof/src/main.nr
//
// Proves: sum(reserve_balances) >= liabilities
// AND binds the proof to specific reserve accounts via an account commitment.
//
// Public inputs/outputs (what the verifier learns):
//   - liabilities: u64   -- total tokens outstanding (issuers already publish this)
//   - solvent: bool      -- true iff sum(balances) >= liabilities
//   - account_commitment: Field -- Poseidon2 hash of the reserve account public keys,
//                                  binding this proof to a specific set of accounts.
//                                  The issuer separately publishes which accounts
//                                  correspond to this commitment.
//
// Private inputs (never leave the prover's machine):
//   - reserve_balances: [u64; N]  -- individual balances in stroops
//   - account_fields: [Field; N]  -- reserve account Ed25519 pubkeys as BN254 Field elements
//                                    (high 2 bits masked to fit; see read_balances.py)
//
// Design notes:
// - N = 4 fixed at compile time. Leaks account count; documented limitation.
// - u64 for balances/liabilities: Field has no native ordering; u64 has safe >=.
// - Units: stroops (1 XLM = 10_000_000 stroops). Do not mix up lumens and stroops.
// - account_commitment does NOT prove the prover controls these accounts (no signature
//   check). It proves the proof was generated with knowledge of these specific pubkeys.
//   Full proof-of-control requires per-account Ed25519 signatures inside the circuit;
//   documented as a roadmap item.

global NUM_RESERVE_ACCOUNTS: u32 = 4;

fn main(
    reserve_balances: [u64; NUM_RESERVE_ACCOUNTS],  // private: balances in stroops
    account_fields:   [Field; NUM_RESERVE_ACCOUNTS], // private: account pubkeys as Fields
    liabilities:      pub u64,                       // public: total liabilities in stroops
) -> pub (bool, Field) {
    let total = sum_balances(reserve_balances);
    let solvent = total >= liabilities;

    // Bind this proof to the specific set of reserve accounts.
    // Pedersen hash over the 4 account Field values.
    let account_commitment = std::hash::pedersen_hash(account_fields);

    (solvent, account_commitment)
}

fn sum_balances(balances: [u64; NUM_RESERVE_ACCOUNTS]) -> u64 {
    let mut total: u64 = 0;
    for i in 0..NUM_RESERVE_ACCOUNTS {
        total += balances[i];
    }
    total
}

// --- Tests ---
// account_fields are arbitrary in tests - commitment value is checked for stability only.

#[test]
fn test_solvent_when_sum_exceeds_liabilities() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [30_000_0000000, 25_000_0000000, 10_000_0000000, 5_000_0000000];
    let liabilities: u64 = 50_000_0000000;
    let fields: [Field; NUM_RESERVE_ACCOUNTS] = [1, 2, 3, 4];
    let (solvent, _) = main(balances, fields, liabilities);
    assert(solvent == true);
}

#[test]
fn test_insolvent_when_sum_below_liabilities() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [10_000_0000000, 5_000_0000000, 1_000_0000000, 500_0000000];
    let liabilities: u64 = 50_000_0000000;
    let fields: [Field; NUM_RESERVE_ACCOUNTS] = [1, 2, 3, 4];
    let (solvent, _) = main(balances, fields, liabilities);
    assert(solvent == false);
}

#[test]
fn test_exact_boundary_is_solvent() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [25_000_0000000, 25_000_0000000, 0, 0];
    let liabilities: u64 = 50_000_0000000;
    let fields: [Field; NUM_RESERVE_ACCOUNTS] = [1, 2, 3, 4];
    let (solvent, _) = main(balances, fields, liabilities);
    assert(solvent == true);
}

#[test]
fn test_zero_reserves_is_insolvent_against_nonzero_liabilities() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [0, 0, 0, 0];
    let liabilities: u64 = 1;
    let fields: [Field; NUM_RESERVE_ACCOUNTS] = [1, 2, 3, 4];
    let (solvent, _) = main(balances, fields, liabilities);
    assert(solvent == false);
}

#[test]
fn test_commitment_is_deterministic() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [10_000_0000000, 10_000_0000000, 10_000_0000000, 10_000_0000000];
    let liabilities: u64 = 30_000_0000000;
    let fields: [Field; NUM_RESERVE_ACCOUNTS] = [100, 200, 300, 400];
    let (_, c1) = main(balances, fields, liabilities);
    let (_, c2) = main(balances, fields, liabilities);
    assert(c1 == c2);
}

#[test]
fn test_different_accounts_give_different_commitment() {
    let balances: [u64; NUM_RESERVE_ACCOUNTS] = [10_000_0000000, 10_000_0000000, 10_000_0000000, 10_000_0000000];
    let liabilities: u64 = 30_000_0000000;
    let fields_a: [Field; NUM_RESERVE_ACCOUNTS] = [100, 200, 300, 400];
    let fields_b: [Field; NUM_RESERVE_ACCOUNTS] = [100, 200, 300, 999];
    let (_, ca) = main(balances, fields_a, liabilities);
    let (_, cb) = main(balances, fields_b, liabilities);
    assert(ca != cb);
}
