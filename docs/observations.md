# SDK observations

Checked against `@zama-fhe/sdk@3.9.2` in `node_modules`, and against the four docs pages named in the brief.

## Config factory

This app uses the viem factory.

```ts
// @zama-fhe/sdk/viem
export declare function createConfig<const TChains extends readonly [FheChain, ...FheChain[]]>(
  params: ZamaConfigViem<TChains>,
): ZamaConfig;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/viem/index.d.ts`

The package also ships two other factories. They are recorded here so they are not mixed up with the viem one.

```ts
// @zama-fhe/sdk
declare function createConfig<const TChains extends readonly [FheChain, ...FheChain[]]>(
  params: ZamaConfigGeneric<TChains>,
): ZamaConfig;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/index-BOw1seYt.d.ts`

```ts
// @zama-fhe/sdk/ethers
export declare function createConfig<const TChains extends readonly [FheChain, ...FheChain[]]>(
  params: ZamaConfigEthers<TChains>,
): ZamaConfig;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/ethers/index.d.ts`

The configuration guide describes `createConfig`. The overview shows the viem factory in its first sample.

## Relayer transports

```ts
// @zama-fhe/sdk/web
export declare function web(options?: WebRelayerOptions): WebRelayerConfig;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/web/index.d.ts`

```ts
// @zama-fhe/sdk/node
declare function node(options?: RelayerOptions): NodeRelayerConfig;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/index-BTAnBQXc.d.ts`. The `@zama-fhe/sdk/node` entry exports this function.

```ts
// @zama-fhe/sdk
declare function cleartext(options?: RelayerOptions): CleartextRelayerConfig;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/cleartext-ivi9Fh0I.d.ts`. The package root exports it. `@zama-fhe/sdk/cleartext` exports it too, and that entry's typings mark the path as deprecated.

The configuration guide describes all three. Browser code uses `web()`. A Node script uses `node()`. `cleartext()` runs with no FHE service, for local development. On Sepolia in the browser, the transport is `web()`, and the chain is the `sepolia` preset from `@zama-fhe/sdk/chains`. The configuration guide says that preset needs no relayer API key.

## Token client

`ZamaSDK` is the entry. Construct it with `new ZamaSDK(config)`.

```ts
createToken(address: Address): Token;
createWrappedToken(address: Address): WrappedToken;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/decryption-DihAqPrc.d.ts`. The class is exported from `@zama-fhe/sdk`.

`createToken` is the confidential token: balance, transfer, operator, decrypt. `createWrappedToken` adds shield and unshield. cUSDC is a wrapper, so shielding uses `createWrappedToken`.

The overview describes `ZamaSDK`, `createWrappedToken`, `shield`, and `balanceOf`.

## Deposit into one vault

```ts
deposit(
  vault: Vault,
  input: Omit<JoinInput, "account">,
  options?: SendJoinOptions,
): Promise<JoinOutcome>;
```

File: `node_modules/@zama-fhe/sdk/dist/esm/vaults/index.d.ts`

`JoinInput` is:

```ts
interface JoinInput {
  readonly account: Address;
  readonly amount: bigint;
}
```

File: `node_modules/@zama-fhe/sdk/dist/esm/decryption-DihAqPrc.d.ts`

The client is `createVaultClient(sdk: ZamaSDK): VaultClient`, from `@zama-fhe/sdk/vaults`. A vault is built with `defineVault`.

This overload takes a `Vault` and an amount. The SDK fills in the signer account. There is no `vaultId` argument on this overload, and the first argument is not a `VaultGroup`.

A second overload takes a group:

```ts
deposit<TGroup extends VaultGroup>(
  group: TGroup,
  input: Omit<GroupJoinInput<VaultIdOf<TGroup>>, "account">,
  options?: SendJoinOptions,
): Promise<JoinOutcome>;
```

`GroupJoinInput` adds `vaultId`. My privet yield calls the `Vault` overload only.

The deposits guide describes `defineVault`, `defineVaultGroup`, `createVaultClient`, and `deposit`. Its sample uses a group. The same page also says a vault on its own is `vaults.deposit(ALPHA, { amount })`, with no `vaultId`. That sentence matches the `Vault` overload above.

The confidentiality page describes what stays public and what stays encrypted. It names no SDK function.
