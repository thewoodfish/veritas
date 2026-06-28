import { NextResponse } from "next/server";
import { readFileSync } from "fs";
import path from "path";

export async function GET() {
  try {
    const circuitPath = path.resolve(
      process.cwd(),
      "../circuits/solvency_proof/src/main.nr"
    );
    const source = readFileSync(circuitPath, "utf8");
    return NextResponse.json({ source });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
