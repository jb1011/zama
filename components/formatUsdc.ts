export function formatUsdc(amount: string): string {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Enter a USDC amount.");
  }
  return value.toFixed(2);
}
