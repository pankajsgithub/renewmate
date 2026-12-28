export function isValidOptionalSubscriptionAmount(amount: string): boolean {
  const trimmedAmount = amount.trim();
  if (!trimmedAmount) {
    return true;
  }

  if (!/^\d+(?:\.\d+)?$/.test(trimmedAmount)) {
    return false;
  }

  const numericAmount = Number(trimmedAmount);
  return Number.isFinite(numericAmount) && numericAmount > 0;
}
