# SplitSettle — group expenses, settled on Stellar

SplitSettle turns a pile of shared expenses ("I paid for dinner, you paid for
the taxi…") into the **smallest possible set of payments**, then executes
those payments for real on the **Stellar testnet**. Every settlement is a
public, verifiable transaction with a memo tying it to the expense run.

Built for **Stellar Hacks: Full Orbit** (December 2026).

## Live proof (testnet, already executed)

One demo run — 3 expenses, 3 people — netted down to **2 payments**, both
confirmed on Stellar testnet:

| From → To | Amount | Transaction | Ledger |
|---|---|---|---|
| Bob → Alice | 10.0000000 XLM | [99d195a5…c27067](https://stellar.expert/explorer/testnet/tx/99d195a506985e7c2769b5b89e5e1790f021d18f6b4feaf4d5702c3d86c27067) | 6377373 |
| Carol → Alice | 10.0000000 XLM | [ca61c73d…f0df7d](https://stellar.expert/explorer/testnet/tx/ca61c73d8b527115cb95511bbe9ef2ea295189329d962ccd6609024934f0df7d) | 6377394 |

Both transactions carry the memo `splitsettle:mq4kh9`. The full machine-readable
record of this run (accounts, hashes, amounts) is in
[`demo-output.json`](./demo-output.json). Run the demo yourself and you get a
fresh set of accounts and hashes — nothing here is mocked.

## Try it in 2 minutes

Requirements: Node.js 20+ and an internet connection (testnet + Friendbot).

```bash
git clone https://github.com/kobayashi0309/splitsettle.git
cd splitsettle
npm install
npm run demo
```

That is the whole demo: it creates and funds three testnet accounts, loads
the sample expenses, prints the netted settlements, submits them on testnet,
and prints each transaction hash with a block-explorer link.

Run the tests (no network needed):

```bash
npm test
```

## How it works

1. **Expenses in, debts netted.** Each expense names a payer, an amount, and
   who shared it. `src/settle.js` splits every expense to the cent (integer
   math only — no float drift), computes everyone's net balance, and greedily
   matches the biggest debtor with the biggest creditor. N people never need
   more than N−1 payments, no matter how many expenses pile up.
2. **Settlements on Stellar.** `src/demo.js` creates one testnet account per
   person, funds it via Friendbot, and submits each netted payment as a real
   Stellar payment operation, tagged with a `splitsettle:<run-id>` memo so a
   whole run can be traced on any explorer.

## Who it is for

Anyone who splits costs in a group — housemates, trip groups, small teams —
and is tired of the end-of-month spreadsheet of who-owes-whom. On Stellar,
each settlement costs a fraction of a cent in fees and settles in seconds, so
"pay everyone back, exactly, right now" becomes a single command instead of a
chore. The netting engine is chain-agnostic and unit-tested; the Stellar
layer is a thin payment executor that could target mainnet or any Stellar
asset (e.g. USDC) without touching the math.

## Project layout

```
src/settle.js   netting engine (pure functions, integer cents)
src/demo.js     end-to-end testnet demo (accounts, funding, payments)
test/           unit tests for the netting engine (node:test)
demo-output.json  proof record of the run shown above
```

## Honest status

- Working: netting engine + tests, testnet account creation and Friendbot
  funding, real settlement payments with memos, proof output.
- Not yet: a web/mobile UI, persistent groups, mainnet support, non-XLM
  assets. The demo uses fresh throwaway accounts per run by design.

## License

MIT
