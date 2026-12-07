# Agent brief: Tidewater, a yield aggregator

You are implementing a small Next.js app. Read this whole file before writing code. Then follow the tasks in order, one task at a time.

The human commits. You do not run git commit. When a task is done, say how to test it, and give the commit message text.

## What the email requires

A fictional partner, Tidewater, is a yield aggregator. Its users earn yield on stablecoins. This build is the session where Tidewater's product managers, business stakeholders, and engineers see how a Zama confidential vault deposit works.

The app lists real confidential vaults on Sepolia. The user picks one and deposits. The amount is encrypted. The vault they picked is public, and the screen says so. There is no hidden allocation, no decoy leg, and no join of several vaults in one transaction.

A production aggregator would also list vaults from other protocols. This build does not. Invented rows, invented yields, and invented transaction hashes are not allowed. The README says, in one line, that the production product would list those other protocols too, and that this build wires only Zama's public Sepolia vaults because that is the integration the session is about.

Sepolia vaults pay no real yield. Show no APY and no projected return.

Two surfaces:

1. `/` the live app. The user connects a wallet, picks a vault, and deposits.
2. `/demo` a replay of the recorded Sepolia run. No wallet. Every step that has a transaction links to it.

The human records the video and deploys. You do not.

## What a deposit hides

Say this on the deposit screen, in the tracker, and in the position, in plain language.

Public:

- the user address
- the vault they joined
- the time
- the direction, deposit
- the batch id
- after settlement, the batch total

Encrypted, until the person below decrypts it:

- the amount
- the user's position
- the user's claim
- the confidential token balance

Who can decrypt:

- The user decrypts their own amount, position, and balance, after they sign a permit. A permit is their signature allowing the decryption service to reveal that value to them.
- The Zama protocol decrypts one number for the batch, the sum, when the batch is dispatched. The contract checks the proof.
- Tidewater never receives a key and cannot decrypt a user's amount.
- The vault owner cannot decrypt a user's amount.

Two limits, also in plain language on the screen:

- A batch with one depositor reveals that deposit, because the published sum is that one amount.
- Shielding USDC is a public transfer. Shielding and depositing in the same breath lets an observer bound the deposit.

Batches dispatch about every 58 minutes. Nothing in the UI may suggest the user can speed that up.

Who sends the transactions:

- The user sends shield, deposit, and claim, and signs the permit.
- A keeper sends dispatch. The call is permissionless. The app does not pretend Tidewater is the only one who can send it.
- The protocol sends the decryption callback that publishes the batch sum.

## Ground truth, do not change

- SDK: `@zama-fhe/sdk@3.9.2` (current `latest`). Never `beta`, never `alpha`, never `4.x`.
- React helpers, if used: `@zama-fhe/react-sdk` at the matching 3.9.x version.
- Chain: Sepolia, id `11155111`. The `sepolia` preset from `@zama-fhe/sdk/chains` carries the protocol addresses. No relayer API key on testnet.
- Deposit into the one vault the user picked, through that vault's own deposit batcher. Do not build a vault group. Do not call the router to hide the chosen vault. The router address is listed so nobody goes looking for a second product.

Shared Sepolia contracts:

```
USDC     0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF
cUSDC    0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639
router   0xD5BBFF95F3401aeC3B111664F6b72EdAe73814e8
```

Vaults to list, USDC only, no deposit gate. Source: the Sepolia table at https://docs.zama.org/protocol/confidential-vault/reference/addresses. Labels are the public deployment ids. The UI must not imply Tidewater has a deal with those firms.

```
bitwise-usdc-rwa-lending
  deposit  0x64D3E697543C03AA37639d671A46F521C3b0e6Fe
  redeem   0x6475e7D437eC86C0dB95F97b603998F712682c92
  cShare   0xc8971a7ff76A16bB052F118d982985aF23325965
  vault    0x5461A9daA6392F8f99AC4825EE1254De00d36Ff0

gauntlet-usdc-frontier
  deposit  0x6e4e16009438B869D73991b415C2de103d7F1a66
  redeem   0xDA5bF86A820cC74BFFadA78Fe8009932ced50F5d
  cShare   0x44F5446cCE7A49553Ba1A0d115c9Bc5E69F21781
  vault    0xAbca19eaBB28E7Af4D4497916e3212E705Bbed59

rockawayx-usdc-high-yield
  deposit  0x6d05867023B804760616728F7C761BD5F9ad9545
  redeem   0x63aC66266e435BB859D932080dc00FFE6e4DDE8e
  cShare   0xA88CF3eE286CEAbE600BEc431BbF2Bf4007d78a0
  vault    0x22ecd6Ff385BAA1728ac8F43B4C4bdaEF3B6D2A7

steakhouse-usdc-high-yield
  deposit  0x5964855395836727Cf62E32d534B54Ccd855eB03
  redeem   0xd06F2a95A810F25745f9dCC1EBb8755877A81726
  cShare   0x9A4Ae4951A756B4742ba3a330911af6c1502eA70
  vault    0x8c309e5F28CA7fAdE124ac2436F8d476bd6C6f74

wintermute-usdc-pendle-looping
  deposit  0x741579B27A8bdD5A09Ed999697FE4D61dCA0A778
  redeem   0x1E948730EB6fe0a29293EE687315ecD8634dA71a
  cShare   0x433303C2B462EbA4bAda3E2665EC45dbA6478Bb6
  vault    0x6A3CE25499643a5Fe2cF80FB6fBC508c27513436

wintermute-usdc-prime
  deposit  0x2A4BfF538bD3389cABAf872A5290B5A9280A49A8
  redeem   0xBb0F1060c371C8b90864354ABe4A91fc30aA70F1
  cShare   0x2Aa3e01a8A3676C2e272d41F13B91823493f9354
  vault    0xA53C74D16B4c0cc5fA80CFA84E4134F2a897899c

wintermute-usdc-select
  deposit  0x672E08e823d230bC7345ddD646BB620273c44E17
  redeem   0xff1d6A1b42ABCf02c1f753398e4E85a025110c33
  cShare   0xedcEC2fD6A4EB5eaE928098829505E5C15e4e71b
  vault    0xa20bC6F7463EAaf600a9E0720aA687a506024fba
```

Leave out `gauntlet-usdc-frontier-v2`. It is a second batcher pair on the same ERC-4626 vault as `gauntlet-usdc-frontier`. Leave out any vault that has a deposit gate. Leave out non USDC assets, so the session has one asset and one flow.

If a listed vault is paused when read from chain, show it as paused and do not deposit into it. The recorded run uses one vault that is open.

These addresses live in exactly one file, `lib/vaults/catalog.ts`.

## Rules

1. Never invent an SDK symbol. Every function, method, and type you use must exist in the `node_modules/@zama-fhe/sdk` typings. If you cannot find it, stop and append to `BLOCKERS.md` with the file you searched and the symbol you needed. Do not guess and do not hand roll a replacement.
2. No private keys anywhere. Not in `.env`, not in fixtures, not in tests. `.env.example` contains names only. The user signs from their browser wallet.
3. The fixture is recorded data. `/demo` reads `fixtures/run.json` and links real transaction hashes. It must not fabricate a hash. A decrypt step may have a null hash, because decryption is a permit and a read, not a chain transaction. No other kind may have a null hash.
4. No new dependency without a line in the README explaining why.
5. Every task ends green: `npx tsc --noEmit` and `npm test` pass, and the acceptance check for that task is demonstrated.
6. If a task cannot be completed as written, write `BLOCKERS.md` and stop. Do not turn this back into a vault group, a decoy list, or a hidden allocation.

## Task 0, spike before you build anything

Goal: replace guesswork with evidence.

1. Install the SDK and viem.
2. Generate `docs/sdk-surface.md` containing the exported symbols of `@zama-fhe/sdk`: every `export` found in its `.d.ts` files, with the file path. A grep over the typings is enough.
3. Write `docs/observations.md` with the exact names of the config factory, the relayer transports, the token client, and the single vault deposit entry point. Quote the signature that deposits into one vault on its own. Confirm there is a path that does not take a vault group.

Docs to read while doing this:

- https://docs.zama.org/protocol/sdk/overview
- https://docs.zama.org/protocol/sdk/guides/configuration
- https://docs.zama.org/protocol/sdk/vaults/deposits
- https://docs.zama.org/protocol/confidential-vault/concepts/confidentiality

Acceptance: `docs/sdk-surface.md` exists and contains the config factory, the transports, and the vault client, with real file paths. `docs/observations.md` names the single vault deposit call.

## Task 1, repo skeleton

Files: `package.json`, `tsconfig.json` (strict), an eslint config, `app/layout.tsx`, `app/page.tsx`, `.env.example`, `README.md` skeleton with headings `Hosted app`, `Video`, `Partner and adaptation`, `Setup`, `Addresses and transactions`, `Reflection`.

Acceptance: `npm run dev` renders, `npx tsc --noEmit` passes.

## Task 2, SDK configuration

File: `lib/zama/config.ts`, exporting `getSdk()` with viem clients, the sepolia preset, a relayer transport appropriate to the runtime, and storage. Safe on the server: no `window` access at module scope.

Acceptance: `scripts/00-check.ts` prints the chain id and the SDK version.

## Task 3, vault catalog and a minimal deposit

Files: `lib/vaults/catalog.ts`, and the smallest live UI on `/` that can send a deposit.

The catalog is the vault list above, typed with whatever `defineVault` the spike confirmed. One vault definition per deployment. No group.

The page lists those vaults, the user picks one, enters a USDC amount, and submits. The SDK encrypts the amount. The wallet signs one transaction to that vault's deposit batcher. The screen states that the amount is encrypted and the chosen vault is public.

Do this task as soon as the page can send. The batch wait starts when the transaction lands. Later tasks may polish the screen. They may not delay this first deposit.

Acceptance: one wallet prompt, one transaction, a real Sepolia hash, the hash shown on the page and copied into the notes for the fixture.

## Task 4, fixture schema

File: `lib/fixture/schema.ts`. Zod schemas for:

```ts
type Step = {
  id: string;
  kind: "mint" | "shield" | "deposit" | "dispatch" | "finalize" | "claim" | "decrypt";
  label: string;
  actor: "user" | "keeper" | "protocol";
  txHash: `0x${string}` | null;
  chainId: number;
  blockNumber: number | null;
  batchId: number | null;
  vaultId: string | null;
  timestamp: string;
  explorerUrl: string | null;
  publicInfo?: string;
};

type Run = {
  partner: "Tidewater";
  network: "sepolia";
  vaultId: string;
  steps: Step[];
};
```

Plus `fixtures/run.example.json` with three plausible steps for tests and for the layout preview. That file is not a real run. `/demo` must refuse to load it.

Acceptance: a test validates the example and rejects a step missing `txHash` where `kind !== "decrypt"`.

## Task 5, the screens as pure components

Files: `components/VaultList.tsx`, `DepositForm.tsx`, `BatchTracker.tsx`, `PositionCard.tsx`, plus `app/preview/page.tsx` rendering all four from the example fixture.

No data fetching, props only. A banner on `/preview` says the layout is a sample, not a recorded run. Responsive down to 390px. USDC amounts show two decimals.

Each component has a place for the public facts, the encrypted facts, and who can decrypt. Copy comes from "What a deposit hides" above.

Acceptance: `/preview` renders and passes `tsc`.

## Task 6, replay reducer

File: `lib/demo/replay.ts`, a pure function `stateAt(run, stepIndex)` returning the UI state for one vault: `idle | shielding | depositing | pending | settled | canceled`.

Acceptance: unit tests walk the example fixture forward and assert the state after each step, including a canceled batch and a quit. Quit is recovery. It is not a second product. The live demo shows a quit only if the recorded run actually canceled.

## Task 7, confidential balance

File: `hooks/useConfidentialBalance.ts`. Loading, locked, decrypted, error. One permit per session, cached.

Acceptance: the hook shows the right number for an address holding cUSDC, and does not ask for the permit again on re render.

## Task 8, open batch on each vault

File: `hooks/useOpenBatches.ts`. For each catalog vault: batch id, state, paused.

Acceptance: `/` lists the open batch per vault, read from chain. A paused vault cannot be selected for deposit.

## Task 9, tracker

File: `hooks/useBatchTracker.ts`, wired into `BatchTracker`. State of the user's batch, time until dispatch, claim when finalized, quit when canceled, explorer link.

Acceptance: the tracker follows the batch from the task 3 deposit. A finalized batch can be claimed from the UI. A canceled batch can be quit from the UI. Do not fake either state.

## Task 10, claim and decrypt

File: `hooks/usePosition.ts`. After the batch finalizes, the user claims, then decrypts their position in that vault. One permit.

Acceptance: the position card shows the decrypted amount for the vault they deposited into, and it states that only they could decrypt it.

## Task 11, real fixture and `/demo`

File: `scripts/record.ts` writes `fixtures/run.json` from the transactions of this run. `app/demo/page.tsx` replays that file with no wallet, a permanent banner "replay of a real Sepolia run", and a working explorer link on every step that has a hash.

Acceptance: `/demo` works in a private window with no extension installed. With `fixtures/run.json` absent, the page says the run is not recorded yet and shows no invented steps.

## Task 12, docs

`README.md` complete: links at the top, Tidewater and what was adapted, setup for an engineer, `.env.example`, SDK version, the catalog addresses, every hash from the run. `APPROACH.md`: one real SDK or docs friction, how AI was used, one thing it got wrong, where the time went.

Acceptance: a stranger can reproduce a deposit using only the README.

## Task 13, deploy

Vercel, no secret in the build environment, smoke test on a phone.

Acceptance: the link works. The first click needs no wallet, because it can open `/demo`.

## Writing style in code

- TypeScript strict, no `any`, and no assertion that a value is present unless a comment says why.
- Comment the why for anything specific to the protocol: batch states, the permit, and why the chosen vault stays public.
- Commit messages look like `feat(vaults): deposit into the vault the user picked` and `docs: readme`.
