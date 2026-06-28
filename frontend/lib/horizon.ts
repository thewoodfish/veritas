const HORIZON = "https://horizon-testnet.stellar.org";
const STROOPS_PER_XLM = 10_000_000;

export async function getXlmBalanceStroops(address: string): Promise<number> {
  const res = await fetch(`${HORIZON}/accounts/${address}`);
  if (!res.ok) throw new Error(`Horizon error for ${address}: ${res.status}`);
  const data = await res.json();
  const native = data.balances?.find((b: { asset_type: string }) => b.asset_type === "native");
  if (!native) throw new Error(`No native balance for ${address}`);
  // Horizon returns balance as "10000.0000000" — multiply to get stroops
  return Math.round(parseFloat(native.balance) * STROOPS_PER_XLM);
}

export async function getReserveBalances(addresses: string[]): Promise<number[]> {
  return Promise.all(addresses.map(getXlmBalanceStroops));
}
