/** Base units as a decimal string for display only (ADR 0007): 46210000000n, 9 → "46.21". */
export function formatUnits(amount: bigint, decimals: number, maxFraction = 4): string {
  const scale = 10n ** BigInt(decimals)
  const whole = amount / scale
  const fraction = (amount % scale)
    .toString()
    .padStart(decimals, '0')
    .slice(0, maxFraction)
    .replace(/0+$/, '')
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fraction ? `${grouped}.${fraction}` : grouped
}

/** A USD value for display (ADR 0007: the only floats): $7,218, $12.40, $0.42. */
export function formatUsd(usd: number): string {
  if (usd < 0.01) return '<$0.01'
  const fraction = usd >= 1_000 ? 0 : 2
  return `$${usd.toLocaleString('en-US', { minimumFractionDigits: fraction, maximumFractionDigits: fraction })}`
}

/** A share of the Wallet, 0 to 1, as 44% or <1%. */
export function formatShare(share: number): string {
  return share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`
}
