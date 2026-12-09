export const positionNote =
  "Only you can decrypt this position, after you sign a permit. My private yield cannot decrypt it, and the vault owner cannot either.";

// Two decimal places is enough to read a share balance. The rest stays in the integer.
export function formatPosition(amount: bigint, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new Error("The share token did not return decimals.");
  }
  const scale = BigInt(10) ** BigInt(decimals);
  const whole = amount / scale;
  const fraction = amount % scale;
  const digits = fraction
    .toString()
    .padStart(decimals, "0")
    .slice(0, 2)
    .padEnd(2, "0");
  return `${whole.toString()}.${digits}`;
}
