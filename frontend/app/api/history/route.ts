import { NextResponse } from "next/server";
import { execSync } from "child_process";

const CONTRACT_ID = process.env.VERIFIER_CONTRACT_ID ?? "";
const ISSUER_KEY_ALIAS = process.env.ISSUER_KEY_ALIAS ?? "reserve1";

export async function GET() {
  try {
    if (!CONTRACT_ID) {
      return NextResponse.json({ error: "VERIFIER_CONTRACT_ID not set" }, { status: 500 });
    }

    const cmd = [
      "stellar contract invoke",
      `--id ${CONTRACT_ID}`,
      `--source ${ISSUER_KEY_ALIAS}`,
      "--network testnet",
      "--send yes",
      "--",
      "history",
    ].join(" ");

    const output = execSync(cmd, {
      env: { ...process.env, PATH: `/opt/homebrew/bin:${process.env.PATH}` },
      stdio: "pipe",
    }).toString();

    const parsed = JSON.parse(output.trim());
    return NextResponse.json({ history: parsed });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
