# My privet yield

A fictional yield aggregator. It lists Zama's public Sepolia USDC vaults. The user picks one and deposits. The amount is encrypted. The chosen vault is public.

## Hosted app

Not hosted yet.

## Video

Not recorded yet.

## Partner and adaptation

My privet yield is a fictional yield aggregator. Its users would normally see vaults from several protocols. This build lists only Zama's public Sepolia USDC vaults, because that is the integration the session is about. A production aggregator would also list vaults from other protocols. Those rows are not here, so the demo never shows an invented yield.

The user picks one vault. One deposit encrypts the amount. The screen says the chosen vault is public.

## Setup

Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

```bash
npx tsc --noEmit
npm test
npm run lint
```

`.env.example` lists every variable the app reads. There are no names in it, because the app reads none. Never put a private key in that file.

### Dependencies

`next`, `react`, and `react-dom` are the app.

`@zama-fhe/sdk` is the Zama SDK, pinned to 3.9.2.

`viem` is the chain client the SDK viem factory expects.

`zod` checks a recorded run. A step needs a transaction hash unless its kind is decrypt. The demo refuses the example file, because that file is a sample.

`typescript` is pinned to 6.0.3. `eslint-config-next` 16 accepts TypeScript from 4.8.4 up to, and not including, 6.1. Release 7.0.2 is outside that range, so this app uses 6.0.3.

`eslint` and `eslint-config-next` lint the app.

`@types/react`, `@types/react-dom`, and `@types/node` supply types for React and Node.js.

## Addresses and transactions

SDK: `@zama-fhe/sdk@3.9.2`

Chain: Sepolia, id `11155111`.

```
USDC   0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF
cUSDC  0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639
```

The router address is recorded in `AGENT-BRIEF.md`. This app does not call it.

Vault addresses land here when the catalog file exists. No deposit has been sent, so there is no transaction hash.

## Reflection

Written later in `APPROACH.md`.
