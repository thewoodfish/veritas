#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, Bytes, Env, Symbol,
};
use ultrahonk_soroban_verifier::{UltraHonkVerifier, VkLoadError, PROOF_BYTES};

#[contract]
pub struct VeritasVerifier;

#[contracterror]
#[repr(u32)]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    VkInvalidLength = 1,
    VkInvalidParameters = 2,
    ProofParseError = 3,
    VerificationFailed = 4,
    VkNotSet = 5,
    AlreadyInitialized = 6,
    InvalidPublicInputs = 7,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct VerificationRecord {
    /// Total liabilities (in stroops) at time of verification.
    pub liabilities: u64,
    /// Ledger sequence number when verification was recorded.
    pub ledger: u32,
    /// Whether sum(reserves) >= liabilities was proven by the circuit.
    pub solvent: bool,
}

fn key_vk() -> Symbol {
    symbol_short!("vk")
}

fn key_record() -> Symbol {
    symbol_short!("record")
}

/// Parse the public inputs from the UltraHonk proof.
///
/// Public inputs layout (keccak oracle hash, 64 bytes total):
///   [0..32]  liabilities — BN254 field element (u64 in the low 8 bytes, big-endian)
///   [32..64] solvent     — BN254 field element (0 = false, 1 = true, last byte)
fn parse_public_inputs(public_inputs: &Bytes) -> Result<(u64, bool), Error> {
    if public_inputs.len() != 64 {
        return Err(Error::InvalidPublicInputs);
    }
    // Liabilities: read the lower 8 bytes of the first 32-byte field element
    let mut liabilities: u64 = 0;
    for i in 24..32u32 {
        liabilities = (liabilities << 8) | public_inputs.get(i).ok_or(Error::InvalidPublicInputs)? as u64;
    }
    // Solvent: the last byte of the second 32-byte field element (0 or 1)
    let solvent_byte = public_inputs.get(63).ok_or(Error::InvalidPublicInputs)?;
    let solvent = solvent_byte != 0;
    Ok((liabilities, solvent))
}

#[contractimpl]
impl VeritasVerifier {
    /// Initialize contract with the UltraHonk verification key for the solvency circuit.
    /// Can only be called once — VK is immutable after deployment.
    pub fn __constructor(env: Env, vk_bytes: Bytes) -> Result<(), Error> {
        if env.storage().instance().has(&key_vk()) {
            return Err(Error::AlreadyInitialized);
        }
        let _ = UltraHonkVerifier::new(&env, &vk_bytes).map_err(|e| match e {
            VkLoadError::WrongLength => Error::VkInvalidLength,
            VkLoadError::InvalidParameters => Error::VkInvalidParameters,
        })?;
        env.storage().instance().set(&key_vk(), &vk_bytes);
        Ok(())
    }

    /// Return the stored verification key bytes for auditability.
    pub fn vk_bytes(env: Env) -> Result<Bytes, Error> {
        env.storage()
            .instance()
            .get(&key_vk())
            .ok_or(Error::VkNotSet)
    }

    /// Verify a solvency proof and record the result on-chain.
    ///
    /// `public_inputs` — raw 64-byte public inputs from Barretenberg
    ///                   encodes [liabilities: field32][solvent: field32]
    /// `proof_bytes`   — UltraHonk proof bytes from Barretenberg (14592 bytes)
    ///
    /// Liabilities and solvent are decoded from the proof's public inputs
    /// so the caller cannot misreport them independently of the proof.
    pub fn verify_and_record(
        env: Env,
        public_inputs: Bytes,
        proof_bytes: Bytes,
    ) -> Result<VerificationRecord, Error> {
        if proof_bytes.len() as usize != PROOF_BYTES {
            return Err(Error::ProofParseError);
        }

        let (liabilities, solvent) = parse_public_inputs(&public_inputs)?;

        let vk_bytes: Bytes = env
            .storage()
            .instance()
            .get(&key_vk())
            .ok_or(Error::VkNotSet)?;

        let verifier = UltraHonkVerifier::new(&env, &vk_bytes).map_err(|e| match e {
            VkLoadError::WrongLength => Error::VkInvalidLength,
            VkLoadError::InvalidParameters => Error::VkInvalidParameters,
        })?;

        verifier
            .verify(&env, &proof_bytes, &public_inputs)
            .map_err(|_| Error::VerificationFailed)?;

        let record = VerificationRecord {
            liabilities,
            ledger: env.ledger().sequence(),
            solvent,
        };
        env.storage().instance().set(&key_record(), &record);
        Ok(record)
    }

    /// Return the most recent on-chain verification result.
    pub fn last_check(env: Env) -> Option<VerificationRecord> {
        env.storage().instance().get(&key_record())
    }
}
