# My privet yield

A fictional yield aggregator on Zama confidential vaults. The home page lists four Sepolia USDC vaults. A deposit calls all four in one transaction. Only the vault you picked receives the amount. The amount is encrypted. An observer cannot tell which vault you picked.

## Hosted app

Not hosted yet.

## Video

Not recorded yet.

## Partner and adaptation

My privet yield is a fictional yield aggregator. Its users would normally see vaults from several protocols. This build lists only Zama's public Sepolia USDC vaults, because that is the integration the session is about. A production aggregator would also list vaults from other protocols. Those rows are not here, so the demo never shows an invented yield.

Sepolia pays no yield. The app shows no APR and no projected return. My privet yield has no deal with the firms named on the vaults.

The home page deposits into the first four vaults together. The vault you click is the one that receives the amount. The other three legs are zero. The browser remembers that choice, so My positions shows one card. The three Wintermute vaults stay in the catalog so an older position can still be read. They are not offered for a new deposit. `gauntlet-usdc-frontier-v2` is left out. It is a second batcher pair on the same vault as `gauntlet-usdc-frontier`.

## Setup

Node.js 22 or newer. A browser wallet on Sepolia, with some Sepolia ETH.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

1. Connect. That is not a transaction. The wallet may ask to switch to Sepolia.
2. Mint mock USDC. You send one public transaction. The amount is the number in the deposit field. It starts at 1.00.
3. Shield into cUSDC. The button stays busy across two prompts. The first approves the cUSDC contract to spend that exact amount of mock USDC. The second wraps it. The wrap amount is public. The result is a confidential balance.
4. Open a vault and choose Deposit. You sign a message first, with no fee. That signature lets you read your confidential USDC balance, so the app can check the amount is there. It does not spend tokens. The browser then encrypts the amount, with no second signature. You then confirm one transaction that contains four confidential transfers.
5. Open My positions. The deposit is pending until the batch settles, about once an hour. A keeper sends dispatch. Anyone may send that call. Nothing in the app can speed the batch up.

Only you can decrypt your amount, your position, and your confidential balance, and only after you sign a permit. The app keeps no key. The vault owner cannot decrypt your amount. When the batch is dispatched, the protocol decrypts the sum of the batch, not your deposit on its own. A batch with one depositor reveals that deposit, because the published sum is that one amount. Shielding just before the deposit is a public transfer, so an observer can bound the amount.

```bash
npx tsc --noEmit
npm test
npm run lint
```

`.env.example` lists every variable the app reads. There are none. Sepolia uses the chain preset shipped with `@zama-fhe/sdk`. The Sepolia relayer needs no API key. Never put a private key in that file.

### Dependencies

`next`, `react`, and `react-dom` are the app. Geist comes from `next/font/google`, so the typeface is not a separate package.

`@zama-fhe/sdk` is the Zama SDK, pinned to 3.9.2.

`viem` is the chain client the SDK viem factory expects. The four deposit calls are sent with `sendCalls`.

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
router 0xD5BBFF95F3401aeC3B111664F6b72EdAe73814e8
```

The router address is in `lib/vaults/catalog.ts`. This app does not call it.

Deposit and redeem batchers, from that same file. The home page deposits into the first four only.

```
bitwise-usdc-rwa-lending
  deposit 0x64D3E697543C03AA37639d671A46F521C3b0e6Fe
  redeem  0x6475e7D437eC86C0dB95F97b603998F712682c92

gauntlet-usdc-frontier
  deposit 0x6e4e16009438B869D73991b415C2de103d7F1a66
  redeem  0xDA5bF86A820cC74BFFadA78Fe8009932ced50F5d

rockawayx-usdc-high-yield
  deposit 0x6d05867023B804760616728F7C761BD5F9ad9545
  redeem  0x63aC66266e435BB859D932080dc00FFE6e4DDE8e

steakhouse-usdc-high-yield
  deposit 0x5964855395836727Cf62E32d534B54Ccd855eB03
  redeem  0xd06F2a95A810F25745f9dCC1EBb8755877A81726

wintermute-usdc-pendle-looping
  deposit 0x741579B27A8bdD5A09Ed999697FE4D61dCA0A778
  redeem  0x1E948730EB6fe0a29293EE687315ecD8634dA71a

wintermute-usdc-prime
  deposit 0x2A4BfF538bD3389cABAf872A5290B5A9280A49A8
  redeem  0xBb0F1060c371C8b90864354ABe4A91fc30aA70F1

wintermute-usdc-select
  deposit 0x672E08e823d230bC7345ddD646BB620273c44E17
  redeem  0xff1d6A1b42ABCf02c1f753398e4E85a025110c33
```

The recorded run is not in the repo yet. `fixtures/run.json` is absent, and `/demo` says the run is not recorded yet. After that session, this section will list each transaction hash, who sent it, and the batch id. Until then the page must not show an invented hash.

## Reflection

See `APPROACH.md`.
