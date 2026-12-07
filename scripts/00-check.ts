import { createRequire } from "node:module";
import { sepolia } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { getSdk } from "../lib/zama/config.ts";

const require = createRequire(import.meta.url);
const version: unknown = require("@zama-fhe/sdk/package.json").version;

const sdk = await getSdk(node());
const chainId = await sdk.provider.getChainId();

if (chainId !== sepolia.id) {
  throw new Error(`Connected chain ${chainId} is not the Sepolia preset ${sepolia.id}.`);
}

if (typeof version !== "string") {
  throw new Error("The SDK package has no version string.");
}

console.log(`chain ${chainId}`);
console.log(`sdk ${version}`);
