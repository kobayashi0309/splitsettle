# Running SplitSettle

## Setup

- Node.js 20 or newer.
- `npm install` (single dependency: `@stellar/stellar-sdk`).
- No environment variables, API keys, or secrets are required. The demo
  generates fresh throwaway testnet keypairs on every run.

## The one command

```bash
npm run demo
```

This runs the full end-to-end demo against Stellar testnet
(`https://horizon-testnet.stellar.org`): creates and Friendbot-funds three
accounts, nets the sample expenses in `src/demo.js`, submits the settlement
payments, and prints transaction hashes plus stellar.expert links. Results
are written to `demo-output.json`.

## Tests

```bash
npm test
```

Unit tests for the netting engine only; no network access needed.
