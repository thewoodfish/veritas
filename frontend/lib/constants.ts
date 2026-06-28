export const RESERVE_ACCOUNTS = [
  "GDMQJ3JISGPEBO7REZ7EERFJEJKVAY5V4PUIRLGLFG42E4EDSASCECT2",
  "GC6SGMM3BCKIPXETWWLN57WA7IODWGCPO4WMTLMY4X2YUUWP7X4TW2VH",
  "GAJT4WYNBZGRLHCW5TS25M6UU5WWETWSVXOLP4FJUBTA5JCBHMNJTOV3",
  "GBRLMKBAZ6U6QHLLKNASUIFTLY3FSCPFBLKPSQOTKC55PZFH5IIVMMKJ",
] as const;

export const NETWORK = "testnet" as const;
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const SOROBAN_RPC_URL = "https://soroban-testnet.stellar.org";

export const VERIFIER_CONTRACT_ID = process.env.NEXT_PUBLIC_VERIFIER_CONTRACT_ID ?? "";

// Demo liabilities in XLM
export const DEMO_LIABILITIES_SOLVENT_XLM = 30_000;   // reserves (40k XLM) cover it
export const DEMO_LIABILITIES_INSOLVENT_XLM = 50_000; // reserves (40k XLM) don't cover it

// 1 XLM = 10,000,000 stroops — all amounts in stroops for the circuit
export const STROOPS_PER_XLM = 10_000_000;
