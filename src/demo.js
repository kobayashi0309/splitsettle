// SplitSettle end-to-end demo on Stellar testnet.
//
//   npm run demo
//
// What happens:
//   1. Three fresh accounts (Alice, Bob, Carol) are created and funded
//      with testnet XLM from Friendbot.
//   2. A realistic set of shared expenses is loaded.
//   3. The netting engine reduces them to the minimal set of payments.
//   4. Each settlement is submitted as a real payment transaction on
//      Stellar testnet, tagged with a memo, and the transaction hash
//      plus a block-explorer link is printed.
//
// Testnet XLM has no monetary value. Secret keys are generated fresh
// for the demo, printed once for transparency, and never reused.

import { writeFileSync } from "node:fs";
import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { settle, netBalances, centsToStellarAmount } from "./settle.js";

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";
const server = new Horizon.Server(HORIZON_URL);

// The shared expenses, in cents (1 XLM = 100 cents here for readability).
// Dinner 90 XLM split by all three, taxi 30 XLM split by all three,
// concert tickets 60 XLM split by Alice and Carol only.
const EXPENSES = [
  { payer: "Alice", amountCents: 9000, participants: ["Alice", "Bob", "Carol"], label: "Dinner" },
  { payer: "Bob", amountCents: 3000, participants: ["Alice", "Bob", "Carol"], label: "Taxi" },
  { payer: "Carol", amountCents: 6000, participants: ["Alice", "Carol"], label: "Concert tickets" },
];

async function fundWithFriendbot(publicKey) {
  const res = await fetch(`${FRIENDBOT_URL}/?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    const body = await res.text();
    // Friendbot answers 400 when the account was already funded; that is fine.
    if (!body.includes("already funded")) {
      throw new Error(`Friendbot funding failed for ${publicKey}: ${body}`);
    }
  }
}

async function pay({ fromKeypair, toPublicKey, amountCents, memoText }) {
  const account = await server.loadAccount(fromKeypair.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination: toPublicKey,
        asset: Asset.native(),
        amount: centsToStellarAmount(amountCents),
      }),
    )
    .addMemo(Memo.text(memoText))
    .setTimeout(120)
    .build();
  tx.sign(fromKeypair);
  return server.submitTransaction(tx);
}

async function main() {
  const runId = Math.random().toString(36).slice(2, 8);
  console.log(`SplitSettle demo run "${runId}" on Stellar testnet\n`);

  // 1. Create and fund one account per person.
  const people = new Map();
  for (const name of ["Alice", "Bob", "Carol"]) {
    const keypair = Keypair.random();
    await fundWithFriendbot(keypair.publicKey());
    people.set(name, keypair);
    console.log(`${name}: ${keypair.publicKey()}`);
  }

  // 2. Show the expenses and the netted result.
  console.log("\nExpenses:");
  for (const e of EXPENSES) {
    console.log(
      `  ${e.label}: ${e.payer} paid ${(e.amountCents / 100).toFixed(2)} XLM, split by ${e.participants.join(", ")}`,
    );
  }
  const balances = netBalances(EXPENSES);
  console.log("\nNet balances (positive = is owed money):");
  for (const [name, bal] of balances) {
    console.log(`  ${name}: ${(bal / 100).toFixed(2)} XLM`);
  }
  const transfers = settle(EXPENSES);
  console.log(`\n${EXPENSES.length} expenses net down to ${transfers.length} payment(s):`);

  // 3. Execute each settlement on testnet.
  const results = [];
  for (const t of transfers) {
    const amount = centsToStellarAmount(t.amountCents);
    const result = await pay({
      fromKeypair: people.get(t.from),
      toPublicKey: people.get(t.to).publicKey(),
      amountCents: t.amountCents,
      memoText: `splitsettle:${runId}`,
    });
    const explorer = `https://stellar.expert/explorer/testnet/tx/${result.hash}`;
    console.log(`  ${t.from} -> ${t.to}: ${amount} XLM`);
    console.log(`    tx: ${result.hash}`);
    console.log(`    ledger: ${result.ledger}  explorer: ${explorer}`);
    results.push({
      from: t.from,
      to: t.to,
      amountXLM: amount,
      hash: result.hash,
      ledger: result.ledger,
      explorer,
    });
  }

  const out = {
    runId,
    network: "testnet",
    horizon: HORIZON_URL,
    accounts: Object.fromEntries([...people].map(([n, k]) => [n, k.publicKey()])),
    settlements: results,
    completedAt: new Date().toISOString(),
  };
  writeFileSync(new URL("../demo-output.json", import.meta.url), JSON.stringify(out, null, 2));
  console.log("\nDone. Settlement proof written to demo-output.json");
}

main().catch((err) => {
  console.error("Demo failed:", err?.response?.data ?? err);
  process.exit(1);
});
