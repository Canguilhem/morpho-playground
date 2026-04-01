import { formatUnits } from 'viem'

const WAD = 10n ** 18n

/** Morpho Vault V2 uses `type(uint128).max` for “no absolute cap”. */
export const UINT128_MAX = 2n ** 128n - 1n

export function isUnlimitedMorphoAbsoluteCap(value: bigint): boolean {
  return value >= UINT128_MAX
}

/**
 * Format a WAD-fixed ratio as a percent (1e18 = 100%).
 * Used for Vault V2 `relativeCap` (share of vault TVL).
 */
export function formatWadPercent(
  wad: bigint,
  maxFractionDigits = 2,
): string {
  if (wad <= 0n) return '0%'
  if (maxFractionDigits < 0 || maxFractionDigits > 6) {
    throw new RangeError('maxFractionDigits must be between 0 and 6')
  }
  const mult = 10n ** BigInt(maxFractionDigits)
  const scaled = (wad * 100n * mult + WAD / 2n) / WAD
  const whole = scaled / mult
  const frac = scaled % mult
  const fracStr = frac
    .toString()
    .padStart(maxFractionDigits, '0')
    .replace(/0+$/, '')
  return fracStr.length > 0 ? `${whole}.${fracStr}%` : `${whole}%`
}

function trimTrailingZeros(s: string): string {
  if (!s.includes('.')) return s
  return s.replace(/\.?0+$/, '')
}

/**
 * Format a token amount (smallest units + decimals) for display.
 * Uses k / M / B suffixes for values ≥ 1k / 1M / 1B **whole tokens** (not wei).
 */
export function formatTokenAmountCompact(
  amount: bigint,
  decimals: number,
  options?: { maxFractionDigits?: number },
): string {
  const fd = options?.maxFractionDigits ?? 2
  if (fd < 0 || fd > 18) {
    throw new RangeError('maxFractionDigits must be between 0 and 18')
  }

  const negative = amount < 0n
  const abs = negative ? -amount : amount
  const sign = negative ? '-' : ''

  const base = 10n ** BigInt(decimals)
  const pow = 10n ** BigInt(fd)

  const thousand = 1000n * base
  const million = 1_000_000n * base
  const billion = 1_000_000_000n * base

  let divisor: bigint
  let suffix: string
  if (abs >= billion) {
    divisor = billion
    suffix = 'B'
  } else if (abs >= million) {
    divisor = million
    suffix = 'M'
  } else if (abs >= thousand) {
    divisor = thousand
    suffix = 'k'
  } else {
    return sign + trimTrailingZeros(formatUnits(amount, decimals))
  }

  const scaled = (abs * pow + divisor / 2n) / divisor
  const intPart = scaled / pow
  const fracPart = scaled % pow
  const fracStr = fracPart.toString().padStart(fd, '0').replace(/0+$/, '')
  const intStr = intPart.toString()
  const core = fracStr.length > 0 ? `${intStr}.${fracStr}` : intStr
  return `${sign}${core}${suffix}`
}
