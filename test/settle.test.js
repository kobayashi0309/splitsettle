import { test } from "node:test";
import assert from "node:assert/strict";
import { splitExpense, netBalances, settle, centsToStellarAmount } from "../src/settle.js";

test("splitExpense divides evenly and keeps the total exact", () => {
  const shares = splitExpense({ payer: "A", amountCents: 1000, participants: ["A", "B", "C"] });
  const total = [...shares.values()].reduce((a, b) => a + b, 0);
  assert.equal(total, 1000);
  assert.equal(shares.get("A"), 334); // remainder cent goes to the first participant
  assert.equal(shares.get("B"), 333);
  assert.equal(shares.get("C"), 333);
});

test("netBalances sums to zero", () => {
  const expenses = [
    { payer: "Alice", amountCents: 9000, participants: ["Alice", "Bob", "Carol"] },
    { payer: "Bob", amountCents: 3000, participants: ["Alice", "Bob", "Carol"] },
    { payer: "Carol", amountCents: 6000, participants: ["Alice", "Carol"] },
  ];
  const balances = netBalances(expenses);
  const sum = [...balances.values()].reduce((a, b) => a + b, 0);
  assert.equal(sum, 0);
  assert.equal(balances.get("Alice"), 2000); // paid 9000, owes 3000+1000+3000
  assert.equal(balances.get("Bob"), -1000); // paid 3000, owes 3000+1000
  assert.equal(balances.get("Carol"), -1000); // paid 6000, owes 3000+1000+3000
});

test("settle produces at most n-1 transfers and clears every debt", () => {
  const expenses = [
    { payer: "Alice", amountCents: 9000, participants: ["Alice", "Bob", "Carol"] },
    { payer: "Bob", amountCents: 3000, participants: ["Alice", "Bob", "Carol"] },
    { payer: "Carol", amountCents: 6000, participants: ["Alice", "Carol"] },
  ];
  const transfers = settle(expenses);
  assert.ok(transfers.length <= 2);
  // Applying the transfers must zero out everyone's balance.
  const balances = netBalances(expenses);
  for (const t of transfers) {
    balances.set(t.from, balances.get(t.from) + t.amountCents);
    balances.set(t.to, balances.get(t.to) - t.amountCents);
  }
  for (const v of balances.values()) assert.equal(v, 0);
});

test("settle with no debts returns no transfers", () => {
  assert.deepEqual(settle([{ payer: "A", amountCents: 500, participants: ["A"] }]), []);
});

test("centsToStellarAmount formats 7-decimal Stellar amounts", () => {
  assert.equal(centsToStellarAmount(1000), "10.0000000");
  assert.equal(centsToStellarAmount(1), "0.0100000");
  assert.equal(centsToStellarAmount(123456), "1234.5600000");
});
