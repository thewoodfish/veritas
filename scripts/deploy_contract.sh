#!/usr/bin/env bash
# Deploy the Veritas UltraHonk verifier contract to Stellar testnet.
# Run from the repo root: ./scripts/deploy_contract.sh
set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONTRACT_DIR="$REPO_ROOT/contracts/veritas-verifier"
CIRCUIT_DIR="$REPO_ROOT/circuits/solvency_proof"
VK_FILE="$CIRCUIT_DIR/target/vk"

echo "=== Veritas — Deploy Verifier Contract ==="
echo ""

# Ensure VK exists
if [ ! -f "$VK_FILE" ]; then
  echo "ERROR: $VK_FILE not found."
  echo "Run proof generation first (scripts/generate_proof.sh)."
  exit 1
fi

# Build the WASM contract
echo "Building WASM contract..."
cd "$CONTRACT_DIR"
cargo build --target wasm32v1-none --release

WASM="$CONTRACT_DIR/target/wasm32v1-none/release/veritas_verifier.wasm"

if [ ! -f "$WASM" ]; then
  echo "ERROR: WASM not found at $WASM"
  exit 1
fi

echo "WASM built: $(wc -c < "$WASM") bytes"
echo ""

# Encode VK as hex for the constructor argument
VK_HEX=$(xxd -p "$VK_FILE" | tr -d '\n')
echo "VK: ${#VK_HEX} hex chars ($(( ${#VK_HEX} / 2 )) bytes)"
echo ""

# Deploy via stellar CLI
echo "Deploying to testnet..."
CONTRACT_ID=$(stellar contract deploy \
  --wasm "$WASM" \
  --source reserve1 \
  --network testnet \
  -- \
  --vk_bytes "$VK_HEX" \
  2>&1)

echo ""
echo "=== Deployed ==="
echo "Contract ID: $CONTRACT_ID"
echo ""
echo "Add to frontend/.env.local:"
echo "NEXT_PUBLIC_VERIFIER_CONTRACT_ID=$CONTRACT_ID"
echo "VERIFIER_CONTRACT_ID=$CONTRACT_ID"
echo ""

# Write to .env.local automatically
ENV_FILE="$REPO_ROOT/frontend/.env.local"
{
  echo "NEXT_PUBLIC_VERIFIER_CONTRACT_ID=$CONTRACT_ID"
  echo "VERIFIER_CONTRACT_ID=$CONTRACT_ID"
  echo "ISSUER_KEY_ALIAS=reserve1"
} > "$ENV_FILE"
echo "Written to $ENV_FILE"
