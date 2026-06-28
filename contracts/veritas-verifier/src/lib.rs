#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short,
    Bytes, BytesN, Env, Symbol, Vec,
};
use ultrahonk_soroban_verifier::{UltraHonkVerifier, VkLoadError, PROOF_BYTES};

#[contract]
pub struct VeritasVerifier;

#[contracterror]
#[repr(u32)]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    VkInvalidLength      = 1,
    VkInvalidParameters  = 2,
    ProofParseError      = 3,
    VerificationFailed   = 4,
    VkNotSet             = 5,
    AlreadyInitialized   = 6,
    InvalidPublicInputs  = 7,
}

/// On-chain record of a single solvency verification.
#[contracttype]
#[derive(Clone, Debug)]
pub struct VerificationRecord {
    /// Total liabilities (in stroops) claimed at time of proof.
    pub liabilities: u64,
    /// Ledger sequence number when the proof was verified.
    pub ledger: u32,
    /// Whether sum(reserves) >= liabilities was proven by the circuit.
    pub solvent: bool,
    /// Pedersen commitment to the reserve account public keys.
    /// Binds this proof to a specific set of accounts without revealing them.
    pub account_commitment: BytesN<32>,
}

const MAX_HISTORY: u32 = 20;

fn key_vk() -> Symbol      { symbol_short!("vk") }
fn key_record() -> Symbol  { symbol_short!("record") }
fn key_history() -> Symbol { symbol_short!("history") }

/// Parse the 96-byte public inputs produced by the solvency circuit.
///
/// Layout (keccak oracle hash, BN254 field elements, big-endian, 32 bytes each):
///   [0..32]  liabilities        — u64 in the low 8 bytes of the field element
///   [32..64] solvent            — 0 = false, 1 = true (last byte)
///   [64..96] account_commitment — Pedersen hash of reserve account pubkeys
fn parse_public_inputs(env: &Env, public_inputs: &Bytes) -> Result<(u64, bool, BytesN<32>), Error> {
    if public_inputs.len() != 96 {
        return Err(Error::InvalidPublicInputs);
    }

    // Liabilities: low 8 bytes of first 32-byte field element (bytes 24..32)
    let mut liabilities: u64 = 0;
    for i in 24..32u32 {
        liabilities = (liabilities << 8)
            | public_inputs.get(i).ok_or(Error::InvalidPublicInputs)? as u64;
    }

    // Solvent: last byte of second 32-byte field element (byte 63)
    let solvent_byte = public_inputs.get(63).ok_or(Error::InvalidPublicInputs)?;
    let solvent = solvent_byte != 0;

    // Account commitment: the full third 32-byte field element (bytes 64..96)
    let mut commitment_arr = [0u8; 32];
    for i in 0..32u32 {
        commitment_arr[i as usize] =
            public_inputs.get(64 + i).ok_or(Error::InvalidPublicInputs)?;
    }
    let account_commitment = BytesN::from_array(env, &commitment_arr);

    Ok((liabilities, solvent, account_commitment))
}

#[contractimpl]
impl VeritasVerifier {
    /// Initialize the contract with the UltraHonk verification key for the solvency circuit.
    /// Immutable after deployment — the VK commits to the circuit logic permanently.
    pub fn __constructor(env: Env, vk_bytes: Bytes) -> Result<(), Error> {
        if env.storage().instance().has(&key_vk()) {
            return Err(Error::AlreadyInitialized);
        }
        let _ = UltraHonkVerifier::new(&env, &vk_bytes).map_err(|e| match e {
            VkLoadError::WrongLength       => Error::VkInvalidLength,
            VkLoadError::InvalidParameters => Error::VkInvalidParameters,
        })?;
        env.storage().instance().set(&key_vk(), &vk_bytes);
        Ok(())
    }

    /// Return the stored verification key for auditability.
    pub fn vk_bytes(env: Env) -> Result<Bytes, Error> {
        env.storage().instance().get(&key_vk()).ok_or(Error::VkNotSet)
    }

    /// Verify a solvency proof and record the result on-chain.
    ///
    /// `public_inputs` — 96 bytes: [liabilities: field32][solvent: field32][commitment: field32]
    /// `proof_bytes`   — UltraHonk proof (14592 bytes)
    ///
    /// All three values are decoded from the proof's public inputs so the caller
    /// cannot misreport any of them independently of the proof.
    pub fn verify_and_record(
        env: Env,
        public_inputs: Bytes,
        proof_bytes: Bytes,
    ) -> Result<VerificationRecord, Error> {
        if proof_bytes.len() as usize != PROOF_BYTES {
            return Err(Error::ProofParseError);
        }

        let (liabilities, solvent, account_commitment) = parse_public_inputs(&env, &public_inputs)?;

        let vk_bytes: Bytes = env
            .storage()
            .instance()
            .get(&key_vk())
            .ok_or(Error::VkNotSet)?;

        let verifier = UltraHonkVerifier::new(&env, &vk_bytes).map_err(|e| match e {
            VkLoadError::WrongLength       => Error::VkInvalidLength,
            VkLoadError::InvalidParameters => Error::VkInvalidParameters,
        })?;

        verifier
            .verify(&env, &proof_bytes, &public_inputs)
            .map_err(|_| Error::VerificationFailed)?;

        let record = VerificationRecord {
            liabilities,
            ledger: env.ledger().sequence(),
            solvent,
            account_commitment,
        };

        // Update latest record
        env.storage().instance().set(&key_record(), &record);

        // Append to history (capped at MAX_HISTORY, oldest dropped first)
        let mut history: Vec<VerificationRecord> = env
            .storage()
            .persistent()
            .get(&key_history())
            .unwrap_or_else(|| Vec::new(&env));
        if history.len() >= MAX_HISTORY {
            history.remove(0);
        }
        history.push_back(record.clone());
        env.storage().persistent().set(&key_history(), &history);

        Ok(record)
    }

    /// Return the most recent on-chain verification result.
    pub fn last_check(env: Env) -> Option<VerificationRecord> {
        env.storage().instance().get(&key_record())
    }

    /// Return the full verification history (up to last 20 records, oldest first).
    pub fn history(env: Env) -> Vec<VerificationRecord> {
        env.storage()
            .persistent()
            .get(&key_history())
            .unwrap_or_else(|| Vec::new(&env))
    }
}
