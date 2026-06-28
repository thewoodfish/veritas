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
    // silently. This is the safe default - do not change to wrapping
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
