import { NextResponse } from "next/server";
import { execSync } from "child_process";

const CONTRACT_ID = process.env.VERIFIER_CONTRACT_ID ?? "";

export async function GET() {
  if (!CONTRACT_ID) {
    return NextResponse.json({ error: "VERIFIER_CONTRACT_ID not set" }, { status: 500 });
  }

  try {
    const cmd = [
      "stellar contract invoke",
      `--id ${CONTRACT_ID}`,
      "--source reserve1",
      "--network testnet",
      "--send yes",
      "--",
      "last_check",
    ].join(" ");

    const output = execSync(cmd, {
      env: { ...process.env, PATH: `/opt/homebrew/bin:${process.env.PATH}` },
      stdio: "pipe",
    }).toString().trim();

    // Output is JSON from Soroban CLI
    const parsed = JSON.parse(output);
    return NextResponse.json({ result: parsed });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
