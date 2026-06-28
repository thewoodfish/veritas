import { NextResponse } from "next/server";
import { RESERVE_ACCOUNTS, STROOPS_PER_XLM } from "@/lib/constants";

const HORIZON = "https://horizon-testnet.stellar.org";

async function getStroops(address: string): Promise<string> {
  const res = await fetch(`${HORIZON}/accounts/${address}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Horizon ${res.status} for ${address}`);
  const data = await res.json();
  const native = data.balances?.find((b: { asset_type: string }) => b.asset_type === "native");
  if (!native) throw new Error(`No native balance for ${address}`);
  // Horizon returns "10000.0000000" — parse to integer stroops
  const stroops = Math.round(parseFloat(native.balance) * STROOPS_PER_XLM);
  return stroops.toString();
}

export async function GET() {
  try {
    const balances = await Promise.all(
      RESERVE_ACCOUNTS.map(async (addr) => ({
        address: addr,
        stroops: await getStroops(addr),
      }))
    );
    return NextResponse.json({ balances });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
