# My private yield

## Hosted app

https://zama-smoky.vercel.app/

## Video

https://youtu.be/ir2puZ7wSyg

A fictional yield aggregator on Zama confidential vaults. The home page lists four Sepolia USDC vaults. A deposit calls all four in one transaction. Only the vault you picked receives the amount. The amount is encrypted. An observer cannot tell which vault you picked.

## Partner and adaptation

The partner is My private yield, a yield aggregator. Its users would normally see vaults from several protocols. This build lists only Zama's public Sepolia USDC vaults, because that is the integration the session is about. A production aggregator would also list vaults from other protocols.

The home page deposits into the first four vaults together. The vault you click is the one that receives the amount. The other three legs are zero. The browser remembers that choice, so My positions shows one card.

## Setup

Node.js 22 or newer. A browser wallet on Sepolia, with some Sepolia ETH. The wallet has to place the four deposit calls in one transaction. If it cannot, the deposit stops, because separate transactions would show which vault you picked.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

1. Connect. The wallet may ask to switch to Sepolia.
2. Mint mock USDC. You send one public transaction. The amount is the number in the deposit field. It starts at 1.00.
3. Shield into cUSDC. The first prompt approves the cUSDC contract to spend that exact amount of mock USDC. The second wraps it. The wrap amount is public. The result is a confidential balance.
4. Open a vault and choose Deposit. You sign a message first, with no fee. That signature lets you read your confidential USDC balance, so the app can check the amount is there. You then confirm one transaction that contains four confidential transfers.
5. Open My positions. The deposit is pending until the batch settles, about once an hour. A keeper sends dispatch. Anyone may send that call.

Only you can decrypt your amount, your position, and your confidential balance, and only after you sign a permit. The app keeps no key. The vault owner cannot decrypt your amount. When the batch is dispatched, the protocol decrypts the sum of the batch, not your deposit on its own. A batch with one depositor reveals that deposit, because the published sum is that one amount.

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

Each vault below is in that same file. `vault` is the share contract. The home page reads its name and its public total. `deposit` and `redeem` are the batchers the wallet calls. The home page deposits into the first four only.

```
bitwise-usdc-rwa-lending
  vault   0x5461A9daA6392F8f99AC4825EE1254De00d36Ff0
  deposit 0x64D3E697543C03AA37639d671A46F521C3b0e6Fe
  redeem  0x6475e7D437eC86C0dB95F97b603998F712682c92

gauntlet-usdc-frontier
  vault   0xAbca19eaBB28E7Af4D4497916e3212E705Bbed59
  deposit 0x6e4e16009438B869D73991b415C2de103d7F1a66
  redeem  0xDA5bF86A820cC74BFFadA78Fe8009932ced50F5d

rockawayx-usdc-high-yield
  vault   0x22ecd6Ff385BAA1728ac8F43B4C4bdaEF3B6D2A7
  deposit 0x6d05867023B804760616728F7C761BD5F9ad9545
  redeem  0x63aC66266e435BB859D932080dc00FFE6e4DDE8e

steakhouse-usdc-high-yield
  vault   0x8c309e5F28CA7fAdE124ac2436F8d476bd6C6f74
  deposit 0x5964855395836727Cf62E32d534B54Ccd855eB03
  redeem  0xd06F2a95A810F25745f9dCC1EBb8755877A81726

wintermute-usdc-pendle-looping
  vault   0x6A3CE25499643a5Fe2cF80FB6fBC508c27513436
  deposit 0x741579B27A8bdD5A09Ed999697FE4D61dCA0A778
  redeem  0x1E948730EB6fe0a29293EE687315ecD8634dA71a

wintermute-usdc-prime
  vault   0xA53C74D16B4c0cc5fA80CFA84E4134F2a897899c
  deposit 0x2A4BfF538bD3389cABAf872A5290B5A9280A49A8
  redeem  0xBb0F1060c371C8b90864354ABe4A91fc30aA70F1

wintermute-usdc-select
  vault   0xa20bC6F7463EAaf600a9E0720aA687a506024fba
  deposit 0x672E08e823d230bC7345ddD646BB620273c44E17
  redeem  0xff1d6A1b42ABCf02c1f753398e4E85a025110c33
```

Recorded run in `fixtures/run.json` for wallet `0x19f8AC32E3D638Ea901a47924c9F13c3090Ccf1E`, vault `steakhouse-usdc-high-yield`, batch 2163.

- Mint, you, [0xcef688d912d63b335da16e9fc66425a20131c6ee821f7befd2250a46afcc2b7f](https://sepolia.etherscan.io/tx/0xcef688d912d63b335da16e9fc66425a20131c6ee821f7befd2250a46afcc2b7f)
- Shield, you, [0xca564da67ab6cca2fa59da493303d3ba350a48d587b76599ffad34b0489d56ae](https://sepolia.etherscan.io/tx/0xca564da67ab6cca2fa59da493303d3ba350a48d587b76599ffad34b0489d56ae) after approval [0x6db1bdc6b9acb0bcf6daa7de5ef2d7dd1ebd69bfa45f3325fa364cb8a2d39910](https://sepolia.etherscan.io/tx/0x6db1bdc6b9acb0bcf6daa7de5ef2d7dd1ebd69bfa45f3325fa364cb8a2d39910)
- Deposit, you, [0x4c37f2c76287c3e5e8020b39bfafadb842aa50ff905dbb537fd12bdf07608d7d](https://sepolia.etherscan.io/tx/0x4c37f2c76287c3e5e8020b39bfafadb842aa50ff905dbb537fd12bdf07608d7d). One transaction joins all four vaults. Steakhouse joined batch 2163. The other three joined batch 2155.
- Dispatch, a keeper, [0xf774a05d6482c94f12bbe6b0780ac4aeb37ab3a56e2f030221db87f5971bf8ef](https://sepolia.etherscan.io/tx/0xf774a05d6482c94f12bbe6b0780ac4aeb37ab3a56e2f030221db87f5971bf8ef)
- Finalize, a keeper, [0xec54be1713793141d50ca5ee78c04d301b19042f1a93518b30097aaeb23ce417](https://sepolia.etherscan.io/tx/0xec54be1713793141d50ca5ee78c04d301b19042f1a93518b30097aaeb23ce417)
- Claim, you, [0x70000636c48df2679a20f81021dec6ae737c716a1e6776821e18ed129fe2a7cc](https://sepolia.etherscan.io/tx/0x70000636c48df2679a20f81021dec6ae737c716a1e6776821e18ed129fe2a7cc)

Open `/demo` to walk through these steps with no wallet. Each step links to its transaction.

## Reflection

See `APPROACH.md`.
