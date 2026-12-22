// SplitSettle core: turn a list of shared expenses into the smallest
// practical set of person-to-person payments that settles every debt.
//
// All money is handled as integer cents (1/100 XLM) so there is no
// floating-point drift. Conversion to Stellar amount strings happens
// only at the payment layer.

/**
 * @typedef {{ payer: string, amountCents: number, participants: string[] }} Expense
 * @typedef {{ from: string, to: string, amountCents: number }} Transfer
 */

/**
 * Split one expense across its participants.
 * The remainder cents go to the earliest participants so the split
 * always adds back up to the exact expense amount.
 * @returns {Map<string, number>} participant -> share in cents
 */
export function splitExpense(expense) {
  const { amountCents, participants } = expense;
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error("amountCents must be a positive integer");
  }
  if (!participants || participants.length === 0) {
    throw new Error("expense needs at least one participant");
  }
  const base = Math.floor(amountCents / participants.length);
  const remainder = amountCents - base * participants.length;
  const shares = new Map();
  participants.forEach((name, i) => {
    shares.set(name, base + (i < remainder ? 1 : 0));
  });
  return shares;
}

/**
 * Net balance per person across all expenses.
 * Positive = the person is owed money. Negative = the person owes.
 * @returns {Map<string, number>}
 */
export function netBalances(expenses) {
  const balances = new Map();
  const add = (name, delta) => balances.set(name, (balances.get(name) ?? 0) + delta);
  for (const expense of expenses) {
    add(expense.payer, expense.amountCents);
    for (const [name, share] of splitExpense(expense)) {
      add(name, -share);
    }
  }
  return balances;
}

/**
 * Greedy netting: repeatedly match the biggest debtor with the biggest
 * creditor. Produces at most (people - 1) transfers.
 * @returns {Transfer[]}
 */
export function settle(expenses) {
  const balances = netBalances(expenses);
  const debtors = [];
  const creditors = [];
  for (const [name, bal] of balances) {
    if (bal < 0) debtors.push({ name, amount: -bal });
    else if (bal > 0) creditors.push({ name, amount: bal });
  }
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const pay = Math.min(debtors[d].amount, creditors[c].amount);
    if (pay > 0) {
      transfers.push({ from: debtors[d].name, to: creditors[c].name, amountCents: pay });
    }
    debtors[d].amount -= pay;
    creditors[c].amount -= pay;
    if (debtors[d].amount === 0) d += 1;
    if (creditors[c].amount === 0) c += 1;
  }
  return transfers;
}

/** Format integer cents as a Stellar amount string, e.g. 1234 -> "12.3400000". */
export function centsToStellarAmount(cents) {
  if (!Number.isInteger(cents) || cents <= 0) {
    throw new Error("cents must be a positive integer");
  }
  const whole = Math.floor(cents / 100);
  const frac = String(cents % 100).padStart(2, "0").padEnd(7, "0");
  return `${whole}.${frac}`;
}
