import { NextRequest, NextResponse } from "next/server";
import { execSync } from "child_process";
import { writeFileSync } from "fs";
import path from "path";
import os from "os";

const CONTRACT_ID = process.env.VERIFIER_CONTRACT_ID ?? "";
const ISSUER_KEY_ALIAS = process.env.ISSUER_KEY_ALIAS ?? "reserve1";

export async function POST(req: NextRequest) {
  try {
    const { proofHex, publicInputsHex } = await req.json();

    if (!CONTRACT_ID) {
      return NextResponse.json({ error: "VERIFIER_CONTRACT_ID not set" }, { status: 500 });
    }

    // Write binary files — the Stellar CLI reads these as raw bytes via -file-path suffix
    const tmpDir = os.tmpdir();
    const proofFile = path.join(tmpDir, "veritas_proof.bin");
    const pubFile = path.join(tmpDir, "veritas_pub.bin");
    writeFileSync(proofFile, Buffer.from(proofHex, "hex"));
    writeFileSync(pubFile, Buffer.from(publicInputsHex, "hex"));

    const cmd = [
      "stellar contract invoke",
      `--id ${CONTRACT_ID}`,
      `--source ${ISSUER_KEY_ALIAS}`,
      "--network testnet",
      "--send yes",
      "--",
      "verify_and_record",
      `--public_inputs-file-path ${pubFile}`,
      `--proof_bytes-file-path ${proofFile}`,
    ].join(" ");

    const output = execSync(cmd, {
      env: { ...process.env, PATH: `/opt/homebrew/bin:${process.env.PATH}` },
      stdio: "pipe",
    }).toString();

    return NextResponse.json({ success: true, output });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
