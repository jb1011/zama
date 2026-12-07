import { sepolia } from "@zama-fhe/sdk/chains";
import { defineVault, defineVaultGroup } from "@zama-fhe/sdk/vaults";

export const usdc = "0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF" as const;
export const cUsdc = "0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639" as const;

// Present so the address is not hunted down elsewhere. The direct group deposit does not call it.
export const router = "0xD5BBFF95F3401aeC3B111664F6b72EdAe73814e8" as const;

const chainId = sepolia.id;

export const catalog = [
  defineVault({
    id: "bitwise-usdc-rwa-lending",
    chainId,
    batchers: {
      deposit: "0x64D3E697543C03AA37639d671A46F521C3b0e6Fe",
      redeem: "0x6475e7D437eC86C0dB95F97b603998F712682c92",
    },
  }),
  defineVault({
    id: "gauntlet-usdc-frontier",
    chainId,
    batchers: {
      deposit: "0x6e4e16009438B869D73991b415C2de103d7F1a66",
      redeem: "0xDA5bF86A820cC74BFFadA78Fe8009932ced50F5d",
    },
  }),
  defineVault({
    id: "rockawayx-usdc-high-yield",
    chainId,
    batchers: {
      deposit: "0x6d05867023B804760616728F7C761BD5F9ad9545",
      redeem: "0x63aC66266e435BB859D932080dc00FFE6e4DDE8e",
    },
  }),
  defineVault({
    id: "steakhouse-usdc-high-yield",
    chainId,
    batchers: {
      deposit: "0x5964855395836727Cf62E32d534B54Ccd855eB03",
      redeem: "0xd06F2a95A810F25745f9dCC1EBb8755877A81726",
    },
  }),
  defineVault({
    id: "wintermute-usdc-pendle-looping",
    chainId,
    batchers: {
      deposit: "0x741579B27A8bdD5A09Ed999697FE4D61dCA0A778",
      redeem: "0x1E948730EB6fe0a29293EE687315ecD8634dA71a",
    },
  }),
  defineVault({
    id: "wintermute-usdc-prime",
    chainId,
    batchers: {
      deposit: "0x2A4BfF538bD3389cABAf872A5290B5A9280A49A8",
      redeem: "0xBb0F1060c371C8b90864354ABe4A91fc30aA70F1",
    },
  }),
  defineVault({
    id: "wintermute-usdc-select",
    chainId,
    batchers: {
      deposit: "0x672E08e823d230bC7345ddD646BB620273c44E17",
      redeem: "0xff1d6A1b42ABCf02c1f753398e4E85a025110c33",
    },
  }),
] as const;

// Four is the most vaults one deposit can hide among. The other catalog vaults stay listed for positions already opened.
export const depositGroup = defineVaultGroup({
  id: "tidewater-usdc",
  vaults: [catalog[0], catalog[1], catalog[2], catalog[3]],
});

export type CatalogVault = (typeof catalog)[number];

// The ERC-4626 vault behind each batcher. totalAssets on this contract is the public TVL.
export const strategies = {
  "bitwise-usdc-rwa-lending": "0x5461A9daA6392F8f99AC4825EE1254De00d36Ff0",
  "gauntlet-usdc-frontier": "0xAbca19eaBB28E7Af4D4497916e3212E705Bbed59",
  "rockawayx-usdc-high-yield": "0x22ecd6Ff385BAA1728ac8F43B4C4bdaEF3B6D2A7",
  "steakhouse-usdc-high-yield": "0x8c309e5F28CA7fAdE124ac2436F8d476bd6C6f74",
  "wintermute-usdc-pendle-looping": "0x6A3CE25499643a5Fe2cF80FB6fBC508c27513436",
  "wintermute-usdc-prime": "0xA53C74D16B4c0cc5fA80CFA84E4134F2a897899c",
  "wintermute-usdc-select": "0xa20bC6F7463EAaf600a9E0720aA687a506024fba",
} as const satisfies Record<CatalogVault["id"], `0x${string}`>;
