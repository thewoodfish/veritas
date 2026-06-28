#!/usr/bin/env bash
# Full proof generation pipeline: read live balances -> update Prover.toml -> prove -> verify locally.
# Usage: ./scripts/generate_proof.sh [liabilities_in_xlm]
# Default liabilities: 30000 XLM (solvent case). Use 50000 for insolvent demo.
set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CIRCUIT_DIR="$REPO_ROOT/circuits/solvency_proof"
LIABILITIES_XLM="${1:-30000}"

echo "=== Veritas — Generate Solvency Proof ==="
echo "Liabilities: $LIABILITIES_XLM XLM"
echo ""

# Step 1: Fetch live balances and update Prover.toml
echo "Fetching live balances from Horizon testnet..."
python3 "$REPO_ROOT/scripts/read_balances.py" "$LIABILITIES_XLM"
echo ""

# Step 2: Generate witness
echo "Generating Noir witness..."
cd "$CIRCUIT_DIR"
nargo execute
echo ""

# Step 3: Generate UltraHonk proof + VK
echo "Generating UltraHonk proof (Barretenberg)..."
bb prove \
  -s ultra_honk \
  -b target/solvency_proof.json \
  -w target/solvency_proof.gz \
  -o target/ \
  --oracle_hash keccak \
  --write_vk

echo ""

# Step 4: Verify locally
echo "Verifying proof locally..."
bb verify -s ultra_honk -k target/vk -p target/proof --oracle_hash keccak
echo ""

echo "=== Proof generation complete ==="
echo "Proof:         target/proof    ($(wc -c < target/proof) bytes)"
echo "Public inputs: target/public_inputs ($(wc -c < target/public_inputs) bytes)"
echo "VK:            target/vk       ($(wc -c < target/vk) bytes)"
echo ""
echo "Run ./scripts/deploy_contract.sh to deploy the Soroban verifier."
